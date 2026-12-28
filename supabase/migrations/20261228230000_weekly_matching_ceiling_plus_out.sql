-- Safe Mode draft: weekly matched-PV ceiling and asymmetric plus-out.
-- This migration is intentionally not applied to any database by this change.
-- Rule: 10,000 matched PV per member per ISO week; after matching, only the
-- stronger pending leg carries forward. The weaker remainder is audited as pv_plus_out.
-- Equal remainders use LEFT as deterministic carry-forward side.
CREATE OR REPLACE FUNCTION public.process_pv_matching(p_member_id uuid, p_source_user_id uuid DEFAULT NULL::uuid, p_source_member_id uuid DEFAULT NULL::uuid, p_package text DEFAULT NULL::text, p_pv_added numeric DEFAULT 0, p_side text DEFAULT 'self'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  m mlm_members%ROWTYPE;
  s mlm_commission_settings%ROWTYPE;
  slab mlm_pair_matching_slabs%ROWTYPE;
  pair_pv numeric;
  left_pv numeric; right_pv numeric;
  matched numeric; pairs integer;
  weekly_matched_pv numeric; weekly_room numeric;
  carry_left numeric; carry_right numeric; plusout_left numeric; plusout_right numeric;
  per_pair numeric; gross numeric; ac numeric; td numeric; rp numeric; net numeric;
  cap numeric; used numeric; room numeric;
  today date := CURRENT_DATE;
  wk text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');
  left_before numeric; right_before numeric;
BEGIN
  SELECT * INTO m FROM mlm_members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND OR m.status <> 'active' THEN
    RETURN jsonb_build_object('skipped','inactive');
  END IF;

  left_before  := m.total_left_pv;
  right_before := m.total_right_pv;
  left_pv  := m.total_left_pv  + m.cf_left_pv;
  right_pv := m.total_right_pv + m.cf_right_pv;

  pair_pv := get_pair_pv_size();
  IF pair_pv IS NULL OR pair_pv <= 0 THEN pair_pv := 30; END IF;

  -- Weekly ceiling is 10,000 matched PV per member ID (100 PV per matched pair unit).
  SELECT COALESCE(SUM(matched_pv), 0)
    INTO weekly_matched_pv
    FROM binary_pv_history
   WHERE member_id = m.id
     AND event_type = 'pv_match'
     AND to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW') = wk;
  weekly_room := GREATEST(10000 - COALESCE(weekly_matched_pv, 0), 0);
  matched := LEAST(left_pv, right_pv, weekly_room);
  pairs   := FLOOR(matched / pair_pv)::int;

  IF pairs <= 0 THEN
    -- If the weekly PV ceiling is already exhausted, retain only the stronger leg.
    -- Equal pending balances deterministically retain LEFT and plus-out RIGHT.
    IF weekly_room < pair_pv THEN
      IF left_pv >= right_pv THEN
        carry_left := left_pv; carry_right := 0;
        plusout_left := 0; plusout_right := right_pv;
      ELSE
        carry_left := 0; carry_right := right_pv;
        plusout_left := left_pv; plusout_right := 0;
      END IF;
      UPDATE mlm_members SET total_left_pv = 0, total_right_pv = 0,
        cf_left_pv = carry_left, cf_right_pv = carry_right, updated_at = now()
      WHERE id = p_member_id;
      IF (plusout_left + plusout_right) > 0 THEN
        INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
          pv_added, side, left_before, right_before, left_after, right_after,
          matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
        VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
          0, 'weekly_ceiling', left_pv, right_pv, 0, 0, 0, 0,
          carry_left, carry_right, 'pv_plus_out',
          'Weekly 10,000 PV ceiling exhausted; plus-out Left=' || plusout_left || ', Right=' || plusout_right);
      END IF;
    END IF;
    IF p_pv_added > 0 THEN
      INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
        pv_added, side, left_before, right_before, left_after, right_after,
        matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
      VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
        p_pv_added, p_side, left_before, right_before, m.total_left_pv, m.total_right_pv,
        0, 0, COALESCE(carry_left,m.cf_left_pv), COALESCE(carry_right,m.cf_right_pv),
        'pv_credit', 'PV credited, no pair formed');
    END IF;
    RETURN jsonb_build_object('pairs',0,'matched_pv',0,'gross',0,'net',0,
      'weekly_ceiling_pv',10000,'weekly_matched_pv',weekly_matched_pv,
      'carry_left',COALESCE(carry_left,m.cf_left_pv),'carry_right',COALESCE(carry_right,m.cf_right_pv),
      'plus_out_left',COALESCE(plusout_left,0),'plus_out_right',COALESCE(plusout_right,0));
  END IF;

  SELECT * INTO s FROM mlm_commission_settings ORDER BY updated_at DESC LIMIT 1;

  SELECT * INTO slab FROM mlm_pair_matching_slabs
   WHERE active = true AND matching_pv <= pair_pv ORDER BY matching_pv DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT * INTO slab FROM mlm_pair_matching_slabs WHERE active = true ORDER BY matching_pv ASC LIMIT 1;
  END IF;

  per_pair := COALESCE(slab.pair_income, 0);
  gross := pairs * per_pair;

  IF s.binary_capping_type = 'daily' THEN
    cap := COALESCE(s.daily_cap_amount, 0);
    used := CASE WHEN m.last_income_date = today THEN COALESCE(m.daily_income,0) ELSE 0 END;
  ELSIF s.binary_capping_type = 'weekly' THEN
    cap := COALESCE(s.weekly_cap_amount, 0);
    used := CASE WHEN m.last_income_week = wk THEN COALESCE(m.weekly_income,0) ELSE 0 END;
  ELSE
    cap := COALESCE(s.monthly_cap_amount, 0); used := 0;
  END IF;
  IF cap > 0 THEN
    room := GREATEST(cap - used, 0);
    IF gross > room THEN
      gross := room;
      IF per_pair > 0 THEN pairs := FLOOR(gross / per_pair)::int; gross := pairs * per_pair; END IF;
    END IF;
  END IF;

  IF pairs <= 0 THEN
    RETURN jsonb_build_object('pairs',0,'matched_pv',0,'gross',0,'net',0,'capped',true);
  END IF;

  -- After a successful match, only the stronger remainder carries forward.
  -- The weaker remainder is plus-out. Equal remainders retain LEFT.
  carry_left := left_pv - (pairs * pair_pv);
  carry_right := right_pv - (pairs * pair_pv);
  IF carry_left >= carry_right THEN
    plusout_left := 0; plusout_right := carry_right; carry_right := 0;
  ELSE
    plusout_right := 0; plusout_left := carry_left; carry_left := 0;
  END IF;

  -- All three deductions computed from the SAME gross pair income
  ac  := ROUND(gross * COALESCE(s.admin_charge_percent,0) / 100.0, 2);
  td  := ROUND(gross * COALESCE(s.tds_percent,0) / 100.0, 2);
  rp  := ROUND(gross * COALESCE(s.repurchase_deduct_percent,0) / 100.0, 2);
  net := GREATEST(gross - ac - td - rp, 0);

  UPDATE mlm_members SET
    total_left_pv  = 0,
    total_right_pv = 0,
    cf_left_pv  = carry_left,
    cf_right_pv = carry_right,
    matched_pv_total = matched_pv_total + (pairs * pair_pv),
    total_matched_pairs = COALESCE(total_matched_pairs,0) + pairs,
    today_matched_pairs = CASE WHEN last_pair_date = today THEN COALESCE(today_matched_pairs,0) ELSE 0 END + pairs,
    total_pair_commission = COALESCE(total_pair_commission,0) + net,
    today_pair_commission = CASE WHEN last_pair_date = today THEN COALESCE(today_pair_commission,0) ELSE 0 END + net,
    pending_commission = COALESCE(pending_commission,0) + net,
    daily_income = (CASE WHEN last_income_date = today THEN COALESCE(daily_income,0) ELSE 0 END) + gross,
    weekly_income = (CASE WHEN last_income_week = wk THEN COALESCE(weekly_income,0) ELSE 0 END) + gross,
    last_pair_date = today,
    last_income_date = today,
    last_income_week = wk,
    updated_at = now()
  WHERE id = p_member_id;

  INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
    pv_added, side, left_before, right_before, left_after, right_after,
    matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
  VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
    p_pv_added, p_side, left_before, right_before, 0, 0,
    pairs * pair_pv, pairs, carry_left, carry_right,
    'pv_match', pairs || ' pair(s) @ ' || pair_pv || ' PV; carry Left=' || carry_left
      || ', carry Right=' || carry_right || '; plus-out Left=' || plusout_left || ', plus-out Right=' || plusout_right);

  IF (plusout_left + plusout_right) > 0 THEN
    INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
      pv_added, side, left_before, right_before, left_after, right_after,
      matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
    VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
      0, 'weekly_ceiling', left_pv, right_pv, 0, 0, 0, 0,
      carry_left, carry_right, 'pv_plus_out',
      'Weekly asymmetric plus-out; Left=' || plusout_left || ', Right=' || plusout_right);
  END IF;

  -- Weekly matching statement row (single source for all reports)
  INSERT INTO mlm_matching_income_logs(
    user_id, pairs_matched, matching_pv, slab_id,
    gross_amount, admin_charge, tds_amount, repurchase_amount, net_amount,
    week_tag, description)
  VALUES (
    m.user_id, pairs, pair_pv, slab.id,
    gross, ac, td, rp, net, wk,
    pairs || ' pair(s) x ' || pair_pv || ' PV = Rs.' || gross
      || ' | Admin ' || COALESCE(s.admin_charge_percent,0) || '% Rs.' || ac
      || ' | TDS ' || COALESCE(s.tds_percent,0) || '% Rs.' || td
      || ' | Repurchase ' || COALESCE(s.repurchase_deduct_percent,0) || '% Rs.' || rp
      || ' | Net Rs.' || net);

  IF net > 0 THEN
    INSERT INTO mlm_income(user_id, type, amount, description, status)
      VALUES (m.user_id, 'binary_matching', net,
              pairs || ' pair(s) @ Rs.' || per_pair || ' (PV ' || pair_pv
              || ', Gross Rs.' || gross || ', Deductions Rs.' || (ac+td+rp) || ')', 'credited');
    INSERT INTO wallets(user_id) VALUES (m.user_id) ON CONFLICT (user_id) DO NOTHING;
    UPDATE wallets SET balance = balance + net, total_earned = total_earned + net, updated_at = now()
      WHERE user_id = m.user_id;
  END IF;

  -- Repurchase share credited once to the repurchase wallet (deducted above, not twice)
  IF rp > 0 THEN
    PERFORM ensure_repurchase_wallet(m.user_id);
    UPDATE repurchase_wallets SET balance = balance + rp, total_earned = COALESCE(total_earned,0) + rp, updated_at = now()
      WHERE user_id = m.user_id;
    INSERT INTO repurchase_wallet_transactions(user_id, amount, type, description, status)
    VALUES (m.user_id, rp, 'credit',
            'Repurchase ' || COALESCE(s.repurchase_deduct_percent,0) || '% of pair income Rs.' || gross, 'completed');
  END IF;

  RETURN jsonb_build_object('pairs',pairs,'matched_pv',pairs*pair_pv,'gross',gross,
    'admin_charge',ac,'tds',td,'repurchase',rp,'net',net,
    'cf_left',carry_left,'cf_right',carry_right,
    'plus_out_left',plusout_left,'plus_out_right',plusout_right,
    'weekly_ceiling_pv',10000,'weekly_matched_pv',weekly_matched_pv + (pairs * pair_pv));
END $function$;

COMMENT ON FUNCTION public.process_pv_matching(uuid, uuid, uuid, text, numeric, text)
IS 'Weekly 10,000 matched-PV ceiling. Stronger pending leg carries forward; weaker remainder is audited as plus-out. Equal remainder tie-break: LEFT carries.';

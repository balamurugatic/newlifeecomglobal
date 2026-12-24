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
  prior int;
  seq_base int;
  fr int[];
  pairs integer := 0;
  i int;
  per_pair numeric; gross numeric; ac numeric; td numeric; rp numeric; net numeric;
  cap numeric; used numeric; room numeric; allowed int;
  today date := CURRENT_DATE;
  wk text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');
  left_before numeric; right_before numeric;
  log_id uuid; net_each numeric;
  strong text;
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
  IF pair_pv IS NULL OR pair_pv <= 0 THEN pair_pv := 100; END IF;

  prior := COALESCE(m.total_matched_pairs, 0);
  fr := parse_pair_ratio('first_pair_ratio', '2:1');
  strong := CASE WHEN left_pv > right_pv THEN 'left' WHEN right_pv > left_pv THEN 'right' ELSE 'equal' END;

  SELECT pp.pairs INTO pairs FROM plan_pv_pairs(left_pv, right_pv, prior, pair_pv, fr[1], fr[2]) pp;

  IF pairs <= 0 THEN
    IF p_pv_added > 0 THEN
      INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
        pv_added, side, left_before, right_before, left_after, right_after,
        matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
      VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
        p_pv_added, p_side, left_before, right_before, m.total_left_pv, m.total_right_pv,
        0, 0, m.cf_left_pv, m.cf_right_pv, 'pv_credit',
        CASE WHEN prior = 0
          THEN 'PV credited, first pair needs ' || (fr[1] * pair_pv) || ' PV on one leg and ' || (fr[2] * pair_pv) || ' PV on the other'
          ELSE 'PV credited, waiting for ' || pair_pv || ' PV on both legs' END);
    END IF;
    RETURN jsonb_build_object('pairs',0,'matched_pv',0,'gross',0,'net',0);
  END IF;

  SELECT * INTO s FROM mlm_commission_settings ORDER BY updated_at DESC LIMIT 1;
  SELECT * INTO slab FROM mlm_pair_matching_slabs
   WHERE active = true AND matching_pv <= pair_pv ORDER BY matching_pv DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT * INTO slab FROM mlm_pair_matching_slabs WHERE active = true ORDER BY matching_pv ASC LIMIT 1;
  END IF;
  per_pair := COALESCE(slab.pair_income, 0);

  -- Existing capping rules trim pairs without flushing unmatched PV.
  IF s.binary_capping_type = 'daily' THEN
    cap := COALESCE(s.daily_cap_amount, 0);
    used := CASE WHEN m.last_income_date = today THEN COALESCE(m.daily_income,0) ELSE 0 END;
  ELSIF s.binary_capping_type = 'weekly' THEN
    cap := COALESCE(s.weekly_cap_amount, 0);
    used := CASE WHEN m.last_income_week = wk THEN COALESCE(m.weekly_income,0) ELSE 0 END;
  ELSE
    cap := COALESCE(s.monthly_cap_amount, 0); used := 0;
  END IF;
  IF cap > 0 AND per_pair > 0 THEN
    room := GREATEST(cap - used, 0);
    allowed := FLOOR(room / per_pair)::int;
    IF allowed < pairs THEN pairs := allowed; END IF;
  END IF;
  IF pairs <= 0 THEN
    RETURN jsonb_build_object('pairs',0,'matched_pv',0,'gross',0,'net',0,'capped',true);
  END IF;

  gross := pairs * per_pair;
  ac  := ROUND(gross * COALESCE(s.admin_charge_percent,0) / 100.0, 2);
  td  := ROUND(gross * COALESCE(s.tds_percent,0) / 100.0, 2);
  rp  := ROUND(gross * COALESCE(s.repurchase_deduct_percent,0) / 100.0, 2);
  net := GREATEST(gross - ac - td - rp, 0);

  UPDATE mlm_members SET
    total_left_pv  = 0,
    total_right_pv = 0,
    cf_left_pv  = left_pv  - (pairs * pair_pv),
    cf_right_pv = right_pv - (pairs * pair_pv),
    matched_pv_total = matched_pv_total + (pairs * pair_pv),
    total_matched_pairs = COALESCE(total_matched_pairs,0) + pairs,
    today_matched_pairs = CASE WHEN last_pair_date = today THEN COALESCE(today_matched_pairs,0) ELSE 0 END + pairs,
    total_pair_commission = COALESCE(total_pair_commission,0) + net,
    today_pair_commission = CASE WHEN last_pair_date = today THEN COALESCE(today_pair_commission,0) ELSE 0 END + net,
    pending_commission = COALESCE(pending_commission,0) + net,
    daily_income = (CASE WHEN last_income_date = today THEN COALESCE(daily_income,0) ELSE 0 END) + gross,
    weekly_income = (CASE WHEN last_income_week = wk THEN COALESCE(weekly_income,0) ELSE 0 END) + gross,
    last_pair_date = today, last_income_date = today, last_income_week = wk,
    updated_at = now()
  WHERE id = p_member_id;

  INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
    pv_added, side, left_before, right_before, left_after, right_after,
    matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
  VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
    p_pv_added, p_side, left_before, right_before, 0, 0,
    pairs * pair_pv, pairs, left_pv - (pairs * pair_pv), right_pv - (pairs * pair_pv),
    'pv_match', pairs || ' pair(s) @ ' || pair_pv || ' PV per leg'
      || CASE WHEN prior = 0 THEN ' (first pair qualified at ' || fr[1] || ':' || fr[2] || ')' ELSE '' END);

  INSERT INTO mlm_matching_income_logs(
    user_id, pairs_matched, matching_pv, slab_id,
    gross_amount, admin_charge, tds_amount, repurchase_amount, net_amount, week_tag, description)
  VALUES (m.user_id, pairs, pair_pv, slab.id, gross, ac, td, rp, net, wk,
    pairs || ' pair(s) x ' || pair_pv || ' PV per leg = Rs.' || gross
      || ' | Admin ' || COALESCE(s.admin_charge_percent,0) || '% Rs.' || ac
      || ' | TDS ' || COALESCE(s.tds_percent,0) || '% Rs.' || td
      || ' | Repurchase ' || COALESCE(s.repurchase_deduct_percent,0) || '% Rs.' || rp
      || ' | Net Rs.' || net)
  RETURNING id INTO log_id;

  net_each := ROUND(net / pairs, 2);
  -- The record sequence continues after the highest pair already stored for this
  -- member. total_matched_pairs can be lower than that (a business reset zeroes the
  -- counter but keeps the audit records), so it must not be used as the sequence.
  -- The member row is locked FOR UPDATE above, so this read cannot race.
  SELECT GREATEST(prior, COALESCE(MAX(pair_number), 0)) INTO seq_base
    FROM pair_match_records WHERE member_id = m.id;
  FOR i IN 1..pairs LOOP
    INSERT INTO pair_match_records(member_id, user_id, pair_number, matching_ratio, strong_side,
      left_count_consumed, right_count_consumed, left_pv_consumed, right_pv_consumed,
      commission_amount, net_amount, commission_status, income_log_id, source_member_id)
    VALUES (m.id, m.user_id, seq_base + i,
      CASE WHEN prior + i = 1 THEN fr[1] || ':' || fr[2] ELSE '1:1' END,
      CASE WHEN prior + i = 1 THEN strong ELSE 'equal' END,
      1, 1, pair_pv, pair_pv,
      per_pair, net_each, CASE WHEN net > 0 THEN 'credited' ELSE 'matched' END, log_id, p_source_member_id);
  END LOOP;

  IF net > 0 THEN
    INSERT INTO mlm_income(user_id, type, amount, description, status)
      VALUES (m.user_id, 'binary_matching', net,
              pairs || ' pair(s) @ Rs.' || per_pair || ' (PV ' || pair_pv
              || ', Gross Rs.' || gross || ', Deductions Rs.' || (ac+td+rp) || ')', 'credited');
    INSERT INTO wallets(user_id) VALUES (m.user_id) ON CONFLICT (user_id) DO NOTHING;
    UPDATE wallets SET balance = balance + net, total_earned = total_earned + net, updated_at = now()
      WHERE user_id = m.user_id;
  END IF;

  IF rp > 0 THEN
    PERFORM ensure_repurchase_wallet(m.user_id);
    UPDATE repurchase_wallets SET balance = balance + rp, total_credited = COALESCE(total_credited,0) + rp, updated_at = now()
      WHERE user_id = m.user_id;
    INSERT INTO repurchase_wallet_transactions(user_id, direction, amount, source, reference_id, description)
    VALUES (m.user_id, 'credit', rp, 'pair_matching', log_id,
            'Repurchase ' || COALESCE(s.repurchase_deduct_percent,0) || '% of pair income Rs.' || gross);
  END IF;

  RETURN jsonb_build_object('pairs',pairs,'matched_pv',pairs*pair_pv,'gross',gross,
    'admin_charge',ac,'tds',td,'repurchase',rp,'net',net,'first_pair',prior=0,
    'left_units_used',pairs,'right_units_used',pairs,
    'cf_left',left_pv-(pairs*pair_pv),'cf_right',right_pv-(pairs*pair_pv));
END $function$;

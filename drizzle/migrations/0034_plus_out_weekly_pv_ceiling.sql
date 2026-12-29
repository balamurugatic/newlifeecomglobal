-- Plus Out and the 10,000 matched-PV weekly ceiling (owner approved 29 Dec 2026), on the Sunday-Saturday business week.
-- This is scripts/sql/weekly_pv_credit_review.sql with only its two week lines pointed at the shared business week.
-- Existing records, balances, vouchers and credited commissions are not rewritten.
-- Target: the existing credit_pv_to_tree -> process_pv_matching flow.
-- No historical rows, wallet balances, vouchers or commissions are rewritten.

-- Explicit Plus Out audit fields for future PV-credit events.
ALTER TABLE public.binary_pv_history
  ADD COLUMN IF NOT EXISTS plus_out_left_pv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS plus_out_right_pv numeric NOT NULL DEFAULT 0;

-- Weekly usage is read from the existing audit history, not from a second
-- matching engine. The member row lock below serializes writers per member.
CREATE INDEX IF NOT EXISTS idx_pv_history_member_match_week
  ON public.binary_pv_history (member_id, created_at DESC)
  WHERE event_type = 'pv_match';

CREATE OR REPLACE FUNCTION public.process_pv_matching(p_member_id uuid, p_source_user_id uuid DEFAULT NULL::uuid, p_source_member_id uuid DEFAULT NULL::uuid, p_package text DEFAULT NULL::text, p_pv_added numeric DEFAULT 0, p_side text DEFAULT 'self'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
DECLARE
  m mlm_members%ROWTYPE;
  s mlm_commission_settings%ROWTYPE;
  slab mlm_pair_matching_slabs%ROWTYPE;
  pair_pv numeric;
  left_pv numeric; right_pv numeric;
  prior int;
  seq_base int;
  fr int[];
  planned_pairs integer := 0;
  pairs integer := 0;
  payable_pairs integer := 0;
  income_capped_pairs integer := 0;
  weekly_allowed_pairs integer := 0;
  i int;
  per_pair numeric; gross numeric; ac numeric; td numeric; rp numeric; net numeric;
  cap numeric; used numeric; room numeric; allowed int;
  weekly_limit numeric := 10000;
  weekly_used_pv numeric := 0;
  week_start timestamptz;
  today date := CURRENT_DATE;
  wk text := business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date);
  left_before numeric; right_before numeric;
  remaining_left numeric; remaining_right numeric;
  cf_left numeric; cf_right numeric;
  plus_out_left numeric := 0; plus_out_right numeric := 0;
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

  -- Existing first-pair qualification and subsequent 1:1 matching are preserved.
  SELECT pp.pairs INTO planned_pairs
    FROM plan_pv_pairs(left_pv, right_pv, prior, pair_pv, fr[1], fr[2]) pp;

  IF planned_pairs <= 0 THEN
    -- No successful match: do not Plus Out, including while 200 + 100 first-pair
    -- qualification is still incomplete. Carry-forward survives week rollover.
    IF p_pv_added > 0 THEN
      INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
        pv_added, side, left_before, right_before, left_after, right_after,
        matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
      VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
        p_pv_added, p_side, left_before, right_before, m.total_left_pv, m.total_right_pv,
        0, 0, m.cf_left_pv, m.cf_right_pv, 'pv_credit',
        CASE WHEN prior = 0
          THEN 'PV credited, first pair needs ' || (fr[1] * pair_pv) || ' PV on one leg and ' || (fr[2] * pair_pv) || ' PV on the other; no Plus Out'
          ELSE 'PV credited, waiting for ' || pair_pv || ' PV on both legs; no Plus Out' END);
    END IF;
    RETURN jsonb_build_object('pairs',0,'matched_pv',0,'gross',0,'net',0,'plus_out_left',0,'plus_out_right',0);
  END IF;

  -- Business week in India time (Sunday-Saturday from 3 Jan 2027; see business_week_start).
  -- The allowance resets from history each week; stored carry-forward does not expire.
  week_start := business_week_start((now() AT TIME ZONE 'Asia/Kolkata')::date)::timestamp AT TIME ZONE 'Asia/Kolkata';
  SELECT COALESCE(SUM(h.matched_pv), 0) INTO weekly_used_pv
    FROM binary_pv_history h
   WHERE h.member_id = m.id
     AND h.event_type = 'pv_match'
     AND h.created_at >= week_start;

  weekly_allowed_pairs := GREATEST(FLOOR((weekly_limit - weekly_used_pv) / pair_pv)::int, 0);
  pairs := LEAST(planned_pairs, weekly_allowed_pairs);

  IF pairs <= 0 THEN
    -- The weekly PV ceiling is not an income cap and must not flush or Plus Out PV.
    IF p_pv_added > 0 THEN
      INSERT INTO binary_pv_history(user_id, member_id, source_user_id, source_member_id, package,
        pv_added, side, left_before, right_before, left_after, right_after,
        matched_pv, pairs, cf_left_after, cf_right_after, event_type, note)
      VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
        p_pv_added, p_side, left_before, right_before, m.total_left_pv, m.total_right_pv,
        0, 0, m.cf_left_pv, m.cf_right_pv, 'pv_credit',
        'PV credited, weekly ' || weekly_limit || ' matched-PV ceiling reached; unmatched PV retained');
    END IF;
    RETURN jsonb_build_object('pairs',0,'matched_pv',0,'gross',0,'net',0,
      'weekly_ceiling',true,'weekly_matched_pv',weekly_used_pv,
      'plus_out_left',0,'plus_out_right',0);
  END IF;

  SELECT * INTO s FROM mlm_commission_settings ORDER BY updated_at DESC LIMIT 1;
  SELECT * INTO slab FROM mlm_pair_matching_slabs
   WHERE active = true AND matching_pv <= pair_pv ORDER BY matching_pv DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT * INTO slab FROM mlm_pair_matching_slabs WHERE active = true ORDER BY matching_pv ASC LIMIT 1;
  END IF;
  per_pair := COALESCE(slab.pair_income, 0);

  -- Income capping is separate from the weekly PV ceiling. PV pairs are still
  -- matched; only the number of payable pairs is limited by the existing cap.
  payable_pairs := pairs;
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
    payable_pairs := LEAST(payable_pairs, GREATEST(allowed, 0));
  END IF;
  income_capped_pairs := pairs - payable_pairs;

  gross := payable_pairs * per_pair;
  ac  := ROUND(gross * COALESCE(s.admin_charge_percent,0) / 100.0, 2);
  td  := ROUND(gross * COALESCE(s.tds_percent,0) / 100.0, 2);
  rp  := ROUND(gross * COALESCE(s.repurchase_deduct_percent,0) / 100.0, 2);
  net := GREATEST(gross - ac - td - rp, 0);

  remaining_left := left_pv - (pairs * pair_pv);
  remaining_right := right_pv - (pairs * pair_pv);

  -- After a successful match: carry only the stronger-side remainder and Plus
  -- Out the weaker-side remainder. Equal remainder: carry LEFT, Plus Out RIGHT.
  IF remaining_left >= remaining_right THEN
    cf_left := remaining_left;
    cf_right := 0;
    plus_out_right := remaining_right;
  ELSE
    cf_left := 0;
    cf_right := remaining_right;
    plus_out_left := remaining_left;
  END IF;

  UPDATE mlm_members SET
    total_left_pv  = 0,
    total_right_pv = 0,
    cf_left_pv  = cf_left,
    cf_right_pv = cf_right,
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
    matched_pv, pairs, cf_left_after, cf_right_after,
    plus_out_left_pv, plus_out_right_pv, event_type, note)
  VALUES (m.user_id, m.id, p_source_user_id, p_source_member_id, p_package,
    p_pv_added, p_side, left_before, right_before, 0, 0,
    pairs * pair_pv, pairs, cf_left, cf_right,
    plus_out_left, plus_out_right,
    'pv_match', pairs || ' pair(s) @ ' || pair_pv || ' PV per leg'
      || CASE WHEN prior = 0 THEN ' (first pair qualified at ' || fr[1] || ':' || fr[2] || ')' ELSE '' END
      || '; payable pairs ' || payable_pairs || '; income-capped pairs ' || income_capped_pairs
      || '; Plus Out L ' || plus_out_left || ', R ' || plus_out_right);

  -- Only payable pairs create income and wallet movements. Income-capped pairs
  -- remain visible in pair_match_records with zero commission and no wallet credit.
  IF payable_pairs > 0 THEN
    INSERT INTO mlm_matching_income_logs(
      user_id, pairs_matched, matching_pv, slab_id,
      gross_amount, admin_charge, tds_amount, repurchase_amount, net_amount, week_tag, description)
    VALUES (m.user_id, payable_pairs, pair_pv, slab.id, gross, ac, td, rp, net, wk,
      pairs || ' PV pair(s) matched; ' || payable_pairs || ' payable x ' || pair_pv || ' PV per leg = Rs.' || gross
        || ' | Admin ' || COALESCE(s.admin_charge_percent,0) || '% Rs.' || ac
        || ' | TDS ' || COALESCE(s.tds_percent,0) || '% Rs.' || td
        || ' | Repurchase ' || COALESCE(s.repurchase_deduct_percent,0) || '% Rs.' || rp
        || ' | Net Rs.' || net)
    RETURNING id INTO log_id;
  END IF;

  net_each := CASE WHEN payable_pairs > 0 THEN ROUND(net / payable_pairs, 2) ELSE 0 END;
  -- The member row is locked FOR UPDATE above. Continue after the highest stored
  -- pair number so a reset pair counter cannot reuse an existing unique key.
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
      CASE WHEN i <= payable_pairs THEN per_pair ELSE 0 END,
      CASE WHEN i <= payable_pairs THEN net_each ELSE 0 END,
      CASE WHEN i > payable_pairs THEN 'income_capped' WHEN net > 0 THEN 'credited' ELSE 'matched' END,
      CASE WHEN i <= payable_pairs THEN log_id ELSE NULL END,
      p_source_member_id);
  END LOOP;

  IF net > 0 THEN
    INSERT INTO mlm_income(user_id, type, amount, description, status)
      VALUES (m.user_id, 'binary_matching', net,
              payable_pairs || ' payable pair(s) of ' || pairs || ' matched @ Rs.' || per_pair
              || ' (PV ' || pair_pv || ', Gross Rs.' || gross || ', Deductions Rs.' || (ac+td+rp) || ')', 'credited');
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

  RETURN jsonb_build_object('pairs',pairs,'payable_pairs',payable_pairs,
    'income_capped_pairs',income_capped_pairs,'matched_pv',pairs*pair_pv,
    'gross',gross,'admin_charge',ac,'tds',td,'repurchase',rp,'net',net,
    'first_pair',prior=0,'left_units_used',pairs,'right_units_used',pairs,
    'weekly_matched_pv',weekly_used_pv + (pairs * pair_pv),'weekly_matching_limit',weekly_limit,
    'cf_left',cf_left,'cf_right',cf_right,
    'plus_out_left',plus_out_left,'plus_out_right',plus_out_right);
END $fn$;

-- Keep the existing backend-only execution boundary unchanged.
REVOKE ALL ON FUNCTION public.process_pv_matching(uuid, uuid, uuid, text, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_pv_matching(uuid, uuid, uuid, text, numeric, text) TO service_role;

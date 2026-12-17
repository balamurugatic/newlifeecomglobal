-- 1. Pure planner: how many pairs a member's pending PV makes.
CREATE OR REPLACE FUNCTION public.plan_pv_pairs(
  p_left numeric, p_right numeric, p_prior_pairs integer, p_pair_pv numeric,
  p_first_strong integer DEFAULT 2, p_first_weak integer DEFAULT 1)
RETURNS TABLE(pairs integer, cf_left numeric, cf_right numeric)
LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public'
AS $fn$
DECLARE
  l numeric := GREATEST(COALESCE(p_left, 0), 0);
  r numeric := GREATEST(COALESCE(p_right, 0), 0);
  lu integer; ru integer; n integer := 0;
BEGIN
  IF p_pair_pv IS NULL OR p_pair_pv <= 0 THEN
    RAISE EXCEPTION 'Pair PV must be positive';
  END IF;
  lu := FLOOR(l / p_pair_pv)::int;
  ru := FLOOR(r / p_pair_pv)::int;
  -- First pair needs the qualifying ratio (2:1 either way); later pairs are 1:1.
  -- Every pair, the first included, consumes one equal unit from each leg.
  IF COALESCE(p_prior_pairs, 0) > 0
     OR (GREATEST(lu, ru) >= GREATEST(p_first_strong, p_first_weak)
         AND LEAST(lu, ru) >= LEAST(p_first_strong, p_first_weak)) THEN
    n := LEAST(lu, ru);
  END IF;
  pairs := n;
  cf_left := l - n * p_pair_pv;
  cf_right := r - n * p_pair_pv;
  RETURN NEXT;
END $fn$;
REVOKE ALL ON FUNCTION public.plan_pv_pairs(numeric, numeric, integer, numeric, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.plan_pv_pairs(numeric, numeric, integer, numeric, integer, integer) TO authenticated, service_role;

-- 2. Pair size: 100 PV per leg (old 30 PV rule retired).
CREATE OR REPLACE FUNCTION public.get_pair_pv_size()
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
DECLARE
  v_pair_pv numeric;
BEGIN
  SELECT NULLIF(setting_value, '')::numeric INTO v_pair_pv
  FROM public.mlm_settings
  WHERE setting_key IN ('pair_pv_size', 'pv_pair_size', 'matching_pair_pv')
  ORDER BY updated_at DESC
  LIMIT 1;

  RETURN COALESCE(NULLIF(v_pair_pv, 0), 100);
EXCEPTION WHEN OTHERS THEN
  RETURN 100;
END;
$fn$;

UPDATE public.mlm_settings SET setting_value = '100', updated_at = now() WHERE setting_key = 'pair_pv_size';
UPDATE public.mlm_settings SET setting_value = '500', updated_at = now() WHERE setting_key = 'match_income';
UPDATE public.mlm_settings SET setting_value = '2:1', updated_at = now() WHERE setting_key = 'first_pair_ratio';
UPDATE public.mlm_settings SET setting_value = '1:1', updated_at = now() WHERE setting_key = 'subsequent_pair_ratio';
UPDATE public.mlm_settings SET setting_value = 'false', updated_at = now() WHERE setting_key = 'inc_direct';

-- 3. Pair matching engine.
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
  FOR i IN 1..pairs LOOP
    INSERT INTO pair_match_records(member_id, user_id, pair_number, matching_ratio, strong_side,
      left_count_consumed, right_count_consumed, left_pv_consumed, right_pv_consumed,
      commission_amount, net_amount, commission_status, income_log_id, source_member_id)
    VALUES (m.id, m.user_id, prior + i,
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
END $fn$;

-- 4. Product orders feed the same left/right team PV, once per order; no referral reward.
CREATE OR REPLACE FUNCTION public.credit_order_pv(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
DECLARE
  v_order      orders%ROWTYPE;
  v_member     mlm_members%ROWTYPE;
  v_total_pv   numeric := 0;
  v_walk       jsonb;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_order.pv_credited THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'already_credited');
  END IF;
  IF v_order.payment_status <> 'paid' THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'not_paid');
  END IF;
  IF v_order.user_id IS NULL THEN
    UPDATE orders SET pv_credited = true WHERE id = p_order_id;
    RETURN jsonb_build_object('skipped', true, 'reason', 'guest_order');
  END IF;

  SELECT * INTO v_member FROM mlm_members
    WHERE user_id = v_order.user_id AND status = 'active';
  IF NOT FOUND THEN
    UPDATE orders SET pv_credited = true WHERE id = p_order_id;
    RETURN jsonb_build_object('skipped', true, 'reason', 'not_distributor');
  END IF;

  SELECT COALESCE(SUM(oi.quantity * COALESCE(p.pv, 0)), 0)
    INTO v_total_pv
    FROM order_items oi
    LEFT JOIN products p ON p.id = oi.product_id
   WHERE oi.order_id = p_order_id;

  IF v_total_pv <= 0 THEN
    UPDATE orders SET pv_credited = true, total_pv = 0 WHERE id = p_order_id;
    RETURN jsonb_build_object('skipped', true, 'reason', 'zero_pv');
  END IF;

  -- Mark first so the same order can never add PV twice.
  UPDATE orders
     SET pv_credited = true, total_pv = v_total_pv
   WHERE id = p_order_id;

  v_walk := credit_pv_to_tree(v_member.id, v_total_pv, 'order');

  RETURN jsonb_build_object('credited', true, 'total_pv', v_total_pv, 'matched', v_walk);
END;
$fn$;

-- 5. Affiliate and referral rewards retired.
DROP TRIGGER IF EXISTS direct_referral_on_activation ON public.mlm_members;

CREATE OR REPLACE FUNCTION public.credit_direct_referral(p_referred_user_id uuid, p_event_type text, p_source_ref_id uuid, p_package_code text, p_basis_amount numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
BEGIN
  RETURN jsonb_build_object('skipped', true, 'reason', 'retired');
END; $fn$;

CREATE OR REPLACE FUNCTION public.credit_order_affiliate(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
BEGIN
  RETURN jsonb_build_object('skipped', 'retired');
END; $fn$;

CREATE OR REPLACE FUNCTION public.transfer_direct_to_main(p_amount numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
BEGIN
  RAISE EXCEPTION 'The affiliate programme has been closed';
END; $fn$;

CREATE OR REPLACE FUNCTION public.transfer_affiliate_to_main(p_amount numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
BEGIN
  RAISE EXCEPTION 'The affiliate programme has been closed';
END; $fn$;

UPDATE public.direct_referral_settings SET enabled = false, credit_on_activation = false, credit_on_order = false, updated_at = now();
UPDATE public.direct_referral_package_overrides SET enabled = false;
UPDATE public.affiliate_settings SET enabled = false, updated_at = now();

COMMENT ON TABLE public.affiliate_wallets IS 'DEPRECATED: affiliate programme closed; kept as a historical record';
COMMENT ON TABLE public.affiliate_wallet_transactions IS 'DEPRECATED: affiliate programme closed; kept as a historical record';
COMMENT ON TABLE public.affiliate_settings IS 'DEPRECATED: affiliate programme closed';
COMMENT ON TABLE public.direct_wallets IS 'DEPRECATED: referral reward programme closed; kept as a historical record';
COMMENT ON TABLE public.direct_wallet_transactions IS 'DEPRECATED: referral reward programme closed; kept as a historical record';
COMMENT ON TABLE public.direct_referral_settings IS 'DEPRECATED: referral reward programme closed';
COMMENT ON TABLE public.direct_referral_package_overrides IS 'DEPRECATED: referral reward programme closed';

-- 6. Member dashboard figures.
CREATE OR REPLACE FUNCTION public.get_user_pv_dashboard()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
DECLARE
  m mlm_members%ROWTYPE; pair_pv numeric; fr int[];
  pl numeric; pr numeric; done boolean; next_eligible numeric;
  g numeric; t numeric; a numeric; n numeric; bal numeric;
BEGIN
  SELECT * INTO m FROM mlm_members WHERE user_id = auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('error','no_member'); END IF;
  pair_pv := get_pair_pv_size();
  fr := parse_pair_ratio('first_pair_ratio', '2:1');
  pl := COALESCE(m.total_left_pv,0) + COALESCE(m.cf_left_pv,0);
  pr := COALESCE(m.total_right_pv,0) + COALESCE(m.cf_right_pv,0);
  done := COALESCE(m.total_matched_pairs,0) > 0;
  IF done THEN
    next_eligible := GREATEST(pair_pv - LEAST(pl, pr), 0);
  ELSE
    next_eligible := GREATEST(fr[1]*pair_pv - GREATEST(pl, pr), 0) + GREATEST(fr[2]*pair_pv - LEAST(pl, pr), 0);
  END IF;
  SELECT COALESCE(SUM(gross_amount),0), COALESCE(SUM(tds_amount),0), COALESCE(SUM(admin_charge),0), COALESCE(SUM(net_amount),0)
    INTO g, t, a, n FROM mlm_matching_income_logs l WHERE l.user_id = m.user_id;
  SELECT COALESCE(w.balance,0) INTO bal FROM wallets w WHERE w.user_id = m.user_id;
  RETURN jsonb_build_object(
    'self_pv', m.self_pv,
    'lifetime_pv', m.lifetime_pv,
    'today_pv', CASE WHEN m.last_pv_date = CURRENT_DATE THEN m.today_pv ELSE 0 END,
    'week_pv', CASE WHEN m.last_pv_week = to_char(now() AT TIME ZONE 'Asia/Kolkata','IYYY"-W"IW') THEN m.week_pv ELSE 0 END,
    'month_pv', CASE WHEN m.last_pv_month = to_char(now() AT TIME ZONE 'Asia/Kolkata','YYYY-MM') THEN m.month_pv ELSE 0 END,
    'total_left_pv', m.total_left_pv,
    'total_right_pv', m.total_right_pv,
    'active_left_pv', m.total_left_pv,
    'active_right_pv', m.total_right_pv,
    'matched_pv', m.matched_pv_total,
    'matched_left_pv', m.matched_pv_total,
    'matched_right_pv', m.matched_pv_total,
    'cf_left_pv', m.cf_left_pv,
    'cf_right_pv', m.cf_right_pv,
    'total_matching_pv', m.matched_pv_total,
    'total_matching_pairs', COALESCE(m.total_matched_pairs,0),
    'matching_bonus_earned', m.total_pair_commission,
    'pending_matching_pv', LEAST(pl, pr),
    'pair_pv_size', pair_pv,
    'next_eligible_pv', next_eligible,
    'team_left_pv', pl + COALESCE(m.matched_pv_total,0),
    'team_right_pv', pr + COALESCE(m.matched_pv_total,0),
    'pending_left_pv', pl,
    'pending_right_pv', pr,
    'first_pair_done', done,
    'first_pair_strong_pv', fr[1]*pair_pv,
    'first_pair_weak_pv', fr[2]*pair_pv,
    'gross_commission', g,
    'tds', t,
    'admin_charge', a,
    'net_commission', n,
    'wallet_balance', COALESCE(bal,0)
  );
END $fn$;

-- 7. Admin figures.
CREATE OR REPLACE FUNCTION public.admin_pv_dashboard()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
DECLARE r jsonb;
BEGIN
  IF NOT has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT jsonb_build_object(
    'total_company_pv', COALESCE(SUM(lifetime_pv),0),
    'total_left_pv',    COALESCE(SUM(total_left_pv),0),
    'total_right_pv',   COALESCE(SUM(total_right_pv),0),
    'total_matched_pv', COALESCE(SUM(matched_pv_total),0),
    'total_cf_pv',      COALESCE(SUM(cf_left_pv + cf_right_pv),0),
    'total_pairs',      COALESCE(SUM(total_matched_pairs),0),
    'total_commission', COALESCE(SUM(total_pair_commission),0),
    'pending_left_pv',  COALESCE(SUM(total_left_pv + cf_left_pv),0),
    'pending_right_pv', COALESCE(SUM(total_right_pv + cf_right_pv),0),
    'first_pairs_done', COUNT(*) FILTER (WHERE COALESCE(total_matched_pairs,0) > 0)
  ) INTO r FROM mlm_members;
  RETURN r || jsonb_build_object(
    'daily_pv',   COALESCE((SELECT SUM(pv_added) FROM binary_pv_history WHERE created_at >= CURRENT_DATE),0),
    'weekly_pv',  COALESCE((SELECT SUM(pv_added) FROM binary_pv_history WHERE created_at >= date_trunc('week', now())),0),
    'monthly_pv', COALESCE((SELECT SUM(pv_added) FROM binary_pv_history WHERE created_at >= date_trunc('month', now())),0),
    'pair_pv_size', get_pair_pv_size(),
    'gross_commission', COALESCE((SELECT SUM(gross_amount) FROM mlm_matching_income_logs),0),
    'tds',              COALESCE((SELECT SUM(tds_amount) FROM mlm_matching_income_logs),0),
    'admin_charge',     COALESCE((SELECT SUM(admin_charge) FROM mlm_matching_income_logs),0),
    'net_commission',   COALESCE((SELECT SUM(net_amount) FROM mlm_matching_income_logs),0),
    'wallet_balance',   COALESCE((SELECT SUM(balance) FROM wallets),0)
  );
END $fn$;

CREATE OR REPLACE FUNCTION public.admin_binary_pv_members()
RETURNS TABLE(member_id uuid, user_id uuid, member_code text, full_name text,
  team_left_pv numeric, team_right_pv numeric, first_pair_done boolean, matched_pairs integer,
  pending_left_pv numeric, pending_right_pv numeric,
  gross_commission numeric, tds numeric, admin_charge numeric, net_commission numeric, wallet_balance numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$
  SELECT m.id, m.user_id, m.member_code, COALESCE(p.full_name, 'Member'),
    COALESCE(m.total_left_pv,0) + COALESCE(m.cf_left_pv,0) + COALESCE(m.matched_pv_total,0),
    COALESCE(m.total_right_pv,0) + COALESCE(m.cf_right_pv,0) + COALESCE(m.matched_pv_total,0),
    COALESCE(m.total_matched_pairs,0) > 0,
    COALESCE(m.total_matched_pairs,0)::int,
    COALESCE(m.total_left_pv,0) + COALESCE(m.cf_left_pv,0),
    COALESCE(m.total_right_pv,0) + COALESCE(m.cf_right_pv,0),
    COALESCE(l.g,0), COALESCE(l.t,0), COALESCE(l.a,0), COALESCE(l.n,0),
    COALESCE(w.balance,0)
  FROM public.mlm_members m
  LEFT JOIN public.profiles p ON p.user_id = m.user_id
  LEFT JOIN (
    SELECT x.user_id AS uid, SUM(x.gross_amount) g, SUM(x.tds_amount) t, SUM(x.admin_charge) a, SUM(x.net_amount) n
    FROM public.mlm_matching_income_logs x GROUP BY x.user_id
  ) l ON l.uid = m.user_id
  LEFT JOIN public.wallets w ON w.user_id = m.user_id
  WHERE (select public.has_role((select auth.uid()), 'admin'::app_role))
  ORDER BY COALESCE(m.total_matched_pairs,0) DESC,
           COALESCE(m.total_left_pv,0) + COALESCE(m.cf_left_pv,0) + COALESCE(m.total_right_pv,0) + COALESCE(m.cf_right_pv,0) DESC,
           m.created_at ASC;
$fn$;
REVOKE ALL ON FUNCTION public.admin_binary_pv_members() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_binary_pv_members() TO authenticated, service_role;

-- 8. Commission and PV routines are backend-only; the old count-based engine is retired.
REVOKE ALL ON FUNCTION public.process_pv_matching(uuid, uuid, uuid, text, numeric, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.credit_order_pv(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.credit_pv_to_tree(uuid, numeric, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.credit_direct_referral(uuid, text, uuid, text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.credit_order_affiliate(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fire_pair_matching_for_new_member(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.process_pair_matching_v2(uuid, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_all_pair_matching() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_pv_matching(uuid, uuid, uuid, text, numeric, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.credit_order_pv(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.credit_pv_to_tree(uuid, numeric, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.credit_order_affiliate(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.credit_direct_referral(uuid, text, uuid, text, numeric) TO service_role;
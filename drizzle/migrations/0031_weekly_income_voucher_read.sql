CREATE OR REPLACE FUNCTION public.get_weekly_voucher(p_week_start date, p_member_code text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean;
  m mlm_members%ROWTYPE;
  nm text;
  ws date; t0 timestamptz; t1 timestamptz;
  bf_l numeric; bf_r numeric; cur_l numeric; cur_r numeric; cf_l numeric; cf_r numeric;
  rb_l numeric := 0; rb_r numeric := 0; rc_l numeric := 0; rc_r numeric := 0;
  rm_before numeric := 0; rm_week numeric := 0; rbf_l numeric; rbf_r numeric;
  p_gross numeric; p_admin numeric; p_tds numeric; p_other numeric; p_pairs numeric;
  s_gross numeric; s_admin numeric; s_tds numeric;
  r_gross numeric; r_admin numeric; r_tds numeric;
  direct_amt numeric; misc_amt numeric; net_credited numeric;
  earned_before numeric; paid_before numeric; paid_week numeric;
  a_pct numeric; t_pct numeric;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_week_start IS NULL THEN RAISE EXCEPTION 'Week is required'; END IF;
  is_admin := has_role(uid, 'admin'::app_role) OR has_role(uid, 'super_admin'::app_role);

  IF is_admin AND p_member_code IS NOT NULL AND btrim(p_member_code) <> '' THEN
    SELECT * INTO m FROM mlm_members WHERE member_code = upper(btrim(p_member_code)) LIMIT 1;
  ELSE
    SELECT * INTO m FROM mlm_members WHERE user_id = uid LIMIT 1;
  END IF;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'member_not_found'); END IF;

  SELECT full_name INTO nm FROM profiles WHERE user_id = m.user_id LIMIT 1;

  ws := date_trunc('week', p_week_start::timestamp)::date;
  t0 := ws::timestamp AT TIME ZONE 'Asia/Kolkata';
  t1 := t0 + interval '7 days';

  -- Placement PV: balances stored with each PV event
  SELECT COALESCE(h.left_after,0) + COALESCE(h.cf_left_after,0), COALESCE(h.right_after,0) + COALESCE(h.cf_right_after,0)
    INTO bf_l, bf_r
    FROM binary_pv_history h
   WHERE h.user_id = m.user_id AND h.member_id = m.id AND h.created_at < t0
   ORDER BY h.created_at DESC, h.id DESC LIMIT 1;
  bf_l := COALESCE(bf_l, 0); bf_r := COALESCE(bf_r, 0);

  SELECT COALESCE(SUM(h.pv_added) FILTER (WHERE h.side = 'left'), 0),
         COALESCE(SUM(h.pv_added) FILTER (WHERE h.side = 'right'), 0)
    INTO cur_l, cur_r
    FROM binary_pv_history h
   WHERE h.user_id = m.user_id AND h.member_id = m.id AND h.created_at >= t0 AND h.created_at < t1;

  SELECT COALESCE(h.left_after,0) + COALESCE(h.cf_left_after,0), COALESCE(h.right_after,0) + COALESCE(h.cf_right_after,0)
    INTO cf_l, cf_r
    FROM binary_pv_history h
   WHERE h.user_id = m.user_id AND h.member_id = m.id AND h.created_at >= t0 AND h.created_at < t1
   ORDER BY h.created_at DESC, h.id DESC LIMIT 1;
  cf_l := COALESCE(cf_l, bf_l); cf_r := COALESCE(cf_r, bf_r);

  -- Repurchase PV: credited repurchase orders in each placement leg, less repurchase PV already matched
  IF EXISTS (SELECT 1 FROM orders o WHERE o.is_repurchase AND o.pv_credited AND COALESCE(o.total_pv,0) > 0) THEN
    WITH RECURSIVE tree AS (
      SELECT c.id, c.user_id, c.position::text AS leg
        FROM mlm_members c WHERE c.placement_parent_id = m.id AND c.position::text IN ('left','right')
      UNION
      SELECT c.id, c.user_id, t.leg FROM mlm_members c JOIN tree t ON c.placement_parent_id = t.id
    )
    SELECT COALESCE(SUM(o.total_pv) FILTER (WHERE t.leg = 'left'  AND o.created_at <  t0), 0),
           COALESCE(SUM(o.total_pv) FILTER (WHERE t.leg = 'right' AND o.created_at <  t0), 0),
           COALESCE(SUM(o.total_pv) FILTER (WHERE t.leg = 'left'  AND o.created_at >= t0), 0),
           COALESCE(SUM(o.total_pv) FILTER (WHERE t.leg = 'right' AND o.created_at >= t0), 0)
      INTO rb_l, rb_r, rc_l, rc_r
      FROM tree t JOIN orders o ON o.user_id = t.user_id
     WHERE o.is_repurchase AND o.pv_credited AND o.payment_status = 'paid'
       AND COALESCE(o.total_pv,0) > 0 AND o.created_at < t1;
  END IF;
  SELECT COALESCE(SUM(l.pairs_matched * l.matching_pv) FILTER (WHERE l.created_at <  t0), 0),
         COALESCE(SUM(l.pairs_matched * l.matching_pv) FILTER (WHERE l.created_at >= t0), 0)
    INTO rm_before, rm_week
    FROM repurchase_matching_income_logs l WHERE l.user_id = m.user_id AND l.created_at < t1;
  rbf_l := GREATEST(rb_l - rm_before, 0); rbf_r := GREATEST(rb_r - rm_before, 0);

  -- Income and deductions exactly as already posted
  SELECT COALESCE(SUM(l.gross_amount),0), COALESCE(SUM(l.admin_charge),0), COALESCE(SUM(l.tds_amount),0),
         COALESCE(SUM(l.repurchase_amount),0), COALESCE(SUM(l.pairs_matched),0)
    INTO p_gross, p_admin, p_tds, p_other, p_pairs
    FROM mlm_matching_income_logs l WHERE l.user_id = m.user_id AND l.created_at >= t0 AND l.created_at < t1;

  SELECT COALESCE(SUM(CASE WHEN s.rising_credited_at >= t0 AND s.rising_credited_at < t1 THEN COALESCE(s.rising_amount, s.rising_net, 0) ELSE 0 END)
                + SUM(CASE WHEN s.shining_credited_at >= t0 AND s.shining_credited_at < t1 THEN COALESCE(s.shining_amount, s.shining_net, 0) ELSE 0 END), 0),
         COALESCE(SUM(CASE WHEN s.rising_credited_at >= t0 AND s.rising_credited_at < t1 THEN COALESCE(s.rising_admin, 0) ELSE 0 END)
                + SUM(CASE WHEN s.shining_credited_at >= t0 AND s.shining_credited_at < t1 THEN COALESCE(s.shining_admin, 0) ELSE 0 END), 0),
         COALESCE(SUM(CASE WHEN s.rising_credited_at >= t0 AND s.rising_credited_at < t1 THEN COALESCE(s.rising_tds, 0) ELSE 0 END)
                + SUM(CASE WHEN s.shining_credited_at >= t0 AND s.shining_credited_at < t1 THEN COALESCE(s.shining_tds, 0) ELSE 0 END), 0)
    INTO s_gross, s_admin, s_tds
    FROM star_bonus_status s WHERE s.user_id = m.user_id;

  SELECT COALESCE(SUM(l.gross_amount),0), COALESCE(SUM(l.admin_charge),0), COALESCE(SUM(l.tds_amount),0)
    INTO r_gross, r_admin, r_tds
    FROM repurchase_matching_income_logs l WHERE l.user_id = m.user_id AND l.created_at >= t0 AND l.created_at < t1;

  SELECT COALESCE(SUM(i.amount) FILTER (WHERE i.type ~* 'direct|referral'), 0),
         COALESCE(SUM(i.amount) FILTER (WHERE i.type !~* 'direct|referral|match|pair|star'), 0),
         COALESCE(SUM(i.amount), 0)
    INTO direct_amt, misc_amt, net_credited
    FROM mlm_income i
   WHERE i.user_id = m.user_id AND i.status = 'credited' AND i.created_at >= t0 AND i.created_at < t1;

  SELECT COALESCE(SUM(i.amount), 0) INTO earned_before
    FROM mlm_income i WHERE i.user_id = m.user_id AND i.status = 'credited' AND i.created_at < t0;

  SELECT COALESCE((SELECT SUM(w.amount) FROM withdrawal_requests w
                    WHERE w.user_id = m.user_id AND w.wallet_deducted = true AND w.wallet_released = false AND w.created_at < t0), 0)
       + COALESCE((SELECT SUM(p.amount) FROM payout_requests p
                    WHERE p.user_id = m.user_id AND p.status IN ('paid','processing') AND p.created_at < t0), 0)
    INTO paid_before;
  SELECT COALESCE((SELECT SUM(w.amount) FROM withdrawal_requests w
                    WHERE w.user_id = m.user_id AND w.wallet_deducted = true AND w.wallet_released = false AND w.created_at >= t0 AND w.created_at < t1), 0)
       + COALESCE((SELECT SUM(p.amount) FROM payout_requests p
                    WHERE p.user_id = m.user_id AND p.status IN ('paid','processing') AND p.created_at >= t0 AND p.created_at < t1), 0)
    INTO paid_week;

  SELECT c.admin_charge_percent, c.tds_percent INTO a_pct, t_pct
    FROM mlm_commission_settings c ORDER BY c.updated_at DESC NULLS LAST LIMIT 1;

  RETURN jsonb_build_object(
    'voucher_no', 'NLV-' || to_char(ws, 'IYYY') || 'W' || to_char(ws, 'IW') || '-' || m.member_code,
    'voucher_date', LEAST(ws + 6, (now() AT TIME ZONE 'Asia/Kolkata')::date),
    'member', jsonb_build_object('code', m.member_code, 'name', COALESCE(nm, 'Member')),
    'week', jsonb_build_object('number', to_char(ws, 'IW')::int, 'year', to_char(ws, 'IYYY')::int,
                               'tag', to_char(ws, 'IYYY"-W"IW'), 'start', ws, 'end', ws + 6),
    'rates', jsonb_build_object('admin', COALESCE(a_pct, 0), 'tds', COALESCE(t_pct, 0)),
    'placement', jsonb_build_object(
      'left',  jsonb_build_object('bf', bf_l, 'current', cur_l, 'cf', cf_l),
      'right', jsonb_build_object('bf', bf_r, 'current', cur_r, 'cf', cf_r)),
    'repurchase', jsonb_build_object(
      'left',  jsonb_build_object('bf', rbf_l, 'current', rc_l, 'cf', GREATEST(rbf_l + rc_l - rm_week, 0)),
      'right', jsonb_build_object('bf', rbf_r, 'current', rc_r, 'cf', GREATEST(rbf_r + rc_r - rm_week, 0))),
    'income', jsonb_build_object(
      'brought_forward', GREATEST(earned_before - paid_before, 0),
      'pair_matching', p_gross,
      'pairs', p_pairs,
      'direct_referral', direct_amt,
      'other_bonuses', s_gross + r_gross + misc_amt,
      'admin_charges', p_admin + s_admin + r_admin,
      'tds', p_tds + s_tds + r_tds,
      'other_deductions', p_other,
      'advance', paid_week,
      'net_credited', net_credited)
  );
END
$fn$;

CREATE OR REPLACE FUNCTION public.admin_weekly_voucher_list(p_week_start date)
RETURNS TABLE(member_code text, full_name text, net_amount numeric)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  t0 timestamptz; t1 timestamptz;
BEGIN
  IF uid IS NULL OR NOT (has_role(uid, 'admin'::app_role) OR has_role(uid, 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_week_start IS NULL THEN RAISE EXCEPTION 'Week is required'; END IF;
  t0 := date_trunc('week', p_week_start::timestamp)::date::timestamp AT TIME ZONE 'Asia/Kolkata';
  t1 := t0 + interval '7 days';
  RETURN QUERY
    SELECT mm.member_code::text, COALESCE(p.full_name, 'Member')::text, i.net
      FROM (SELECT x.user_id, SUM(x.amount) AS net FROM mlm_income x
             WHERE x.status = 'credited' AND x.created_at >= t0 AND x.created_at < t1
             GROUP BY x.user_id) i
      JOIN mlm_members mm ON mm.user_id = i.user_id
      LEFT JOIN profiles p ON p.user_id = i.user_id
     ORDER BY i.net DESC, mm.member_code;
END
$fn$;

REVOKE ALL ON FUNCTION public.get_weekly_voucher(date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_weekly_voucher_list(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_weekly_voucher(date, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_weekly_voucher_list(date) TO authenticated, service_role;
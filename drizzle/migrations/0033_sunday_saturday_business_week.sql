-- Sunday-to-Saturday business week cut-over (owner approved 29 Dec 2026).
-- Part 1 is scripts/sql/weekly_voucher_sun_sat_review.sql unchanged.
-- Part 2 changes ONLY the week line(s) of the existing routines, by exact text replacement on the
--        definition currently installed, so every other line (pair rules, Rs.500 pair value, weekly cap,
--        deductions, wallets, payouts) stays byte-for-byte as it is. It stops without changing anything
--        if a routine is not exactly as rehearsed.
-- No table, row, balance, voucher, commission or payment record is rewritten. Stored week labels are kept.
-- Until Sat 2 Jan 2027 every label and period is identical to today's; the new week starts Sun 3 Jan 2027 00:00 IST.

-- ===== Part 1: date helpers and the two voucher read routines =====
-- Weekly Income Voucher on the Sunday-to-Saturday business week (India dates, Asia/Kolkata).
--
-- What it changes (read-only routines only; no table, row, balance or commission is touched):
--   1. Adds three small date helpers shared by the voucher and the PV credit flow.
--   2. get_weekly_voucher: Sunday-Saturday period, member address, Actual / Matched / Carry Forward PV
--      per leg; income Brought Forward stays 0; the unused Repurchase PV statement is no longer returned.
--   3. admin_weekly_voucher_list: same period.
-- Cut-over agreed with the owner:
--   up to Sun 27 Dec 2026        Monday-Sunday weeks, exactly as already issued (not recalculated)
--   Mon 28 Dec 2026 - Sat 2 Jan 2027   one-time six-day closing week
--   from Sun 3 Jan 2027          Sunday-Saturday weeks
-- Week numbers stay continuous: 2026-W52, 2026-W53 (closing week), 2027-W01 (3-9 Jan), ...

CREATE OR REPLACE FUNCTION public.business_week_start(p_day date)
RETURNS date LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN p_day >= DATE '2027-01-03'
              THEN p_day - EXTRACT(DOW FROM p_day)::int            -- Sunday
              ELSE date_trunc('week', p_day::timestamp)::date END  -- Monday (earlier weeks)
$$;

CREATE OR REPLACE FUNCTION public.business_week_end(p_day date)
RETURNS date LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN public.business_week_start(p_day) = DATE '2026-12-28'
              THEN DATE '2027-01-02'                               -- closing week ends on Saturday
              ELSE public.business_week_start(p_day) + 6 END
$$;

-- Week label, e.g. 2027-W01 for 3-9 Jan 2027. Same format as the labels already stored.
CREATE OR REPLACE FUNCTION public.business_week_tag(p_day date)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT to_char(CASE WHEN public.business_week_start(p_day) >= DATE '2027-01-03'
                      THEN public.business_week_start(p_day) + 1
                      ELSE public.business_week_start(p_day) END, 'IYYY"-W"IW')
$$;

REVOKE ALL ON FUNCTION public.business_week_start(date), public.business_week_end(date), public.business_week_tag(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.business_week_start(date), public.business_week_end(date), public.business_week_tag(date) TO authenticated, service_role;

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
  addr text;
  ws date; we date; wn date; t0 timestamptz; t1 timestamptz;
  mt numeric;
  bf_l numeric; bf_r numeric; cur_l numeric; cur_r numeric; cf_l numeric; cf_r numeric;
  p_gross numeric; p_admin numeric; p_tds numeric; p_other numeric; p_pairs numeric;
  s_gross numeric; s_admin numeric; s_tds numeric;
  r_gross numeric; r_admin numeric; r_tds numeric;
  direct_amt numeric; misc_amt numeric; net_credited numeric;
  paid_week numeric;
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

  SELECT full_name, NULLIF(btrim(address), '') INTO nm, addr FROM profiles WHERE user_id = m.user_id LIMIT 1;

  -- Business week in India dates: Sunday to Saturday from 3 Jan 2027; earlier weeks keep their recorded periods.
  ws := business_week_start(p_week_start);
  we := business_week_end(p_week_start);
  wn := CASE WHEN ws >= DATE '2027-01-03' THEN ws + 1 ELSE ws END;  -- day that names the week number
  t0 := ws::timestamp AT TIME ZONE 'Asia/Kolkata';
  t1 := (we + 1)::timestamp AT TIME ZONE 'Asia/Kolkata';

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

  -- Matched PV: PV consumed from each leg by the pairs recorded in this week
  SELECT COALESCE(SUM(h.matched_pv), 0) INTO mt
    FROM binary_pv_history h
   WHERE h.user_id = m.user_id AND h.member_id = m.id AND h.event_type = 'pv_match'
     AND h.created_at >= t0 AND h.created_at < t1;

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

  SELECT COALESCE((SELECT SUM(w.amount) FROM withdrawal_requests w
                    WHERE w.user_id = m.user_id AND w.wallet_deducted = true AND w.wallet_released = false AND w.created_at >= t0 AND w.created_at < t1), 0)
       + COALESCE((SELECT SUM(p.amount) FROM payout_requests p
                    WHERE p.user_id = m.user_id AND p.status IN ('paid','processing') AND p.created_at >= t0 AND p.created_at < t1), 0)
    INTO paid_week;

  SELECT c.admin_charge_percent, c.tds_percent INTO a_pct, t_pct
    FROM mlm_commission_settings c ORDER BY c.updated_at DESC NULLS LAST LIMIT 1;

  RETURN jsonb_build_object(
    'voucher_no', 'NLV-' || to_char(wn, 'IYYY') || 'W' || to_char(wn, 'IW') || '-' || m.member_code,
    'voucher_date', LEAST(we, (now() AT TIME ZONE 'Asia/Kolkata')::date),
    'member', jsonb_build_object('code', m.member_code, 'name', COALESCE(nm, 'Member'), 'address', COALESCE(addr, '')),
    'week', jsonb_build_object('number', to_char(wn, 'IW')::int, 'year', to_char(wn, 'IYYY')::int,
                               'tag', to_char(wn, 'IYYY"-W"IW'), 'start', ws, 'end', we),
    'rates', jsonb_build_object('admin', COALESCE(a_pct, 0), 'tds', COALESCE(t_pct, 0)),
    'placement', jsonb_build_object(
      'left',  jsonb_build_object('actual', cur_l, 'matched', mt, 'cf', cf_l),
      'right', jsonb_build_object('actual', cur_r, 'matched', mt, 'cf', cf_r)),
    'income', jsonb_build_object(
      'brought_forward', 0,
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


REVOKE ALL ON FUNCTION public.get_weekly_voucher(date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_weekly_voucher(date, text) TO authenticated, service_role;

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
  t0 := business_week_start(p_week_start)::timestamp AT TIME ZONE 'Asia/Kolkata';
  t1 := (business_week_end(p_week_start) + 1)::timestamp AT TIME ZONE 'Asia/Kolkata';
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

REVOKE ALL ON FUNCTION public.admin_weekly_voucher_list(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_weekly_voucher_list(date) TO authenticated, service_role;

-- Plain date helpers: harmless to expose, and current_week_tag()/rank_week_start() stay callable as before.
GRANT EXECUTE ON FUNCTION public.business_week_start(date), public.business_week_end(date), public.business_week_tag(date) TO anon;

-- ===== Part 2: week line only, in the routines that stamp or read the weekly label =====
DO $mig$
DECLARE
  r record; def text; n int;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    -- PV credit: weekly PV counter label
    ('credit_pv_to_tree(uuid,numeric,text)',
     $o$wk text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');$o$,
     $n$wk text := business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date);$n$),
    -- Pair matching: weekly cap window and week label on posted income
    ('process_pv_matching(uuid,uuid,uuid,text,numeric,text)',
     $o$wk text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');$o$,
     $n$wk text := business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date);$n$),
    ('process_repurchase_matching(uuid)',
     $o$w text := to_char(now() AT TIME ZONE 'Asia/Kolkata','IYYY"-W"IW');$o$,
     $n$w text := business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date);$n$),
    -- Member dashboard: this week's PV
    ('get_user_pv_dashboard()',
     $o$m.last_pv_week = to_char(now() AT TIME ZONE 'Asia/Kolkata','IYYY"-W"IW')$o$,
     $n$m.last_pv_week = business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date)$n$),
    -- Admin PV dashboard: this week's business
    ('admin_pv_dashboard()',
     $o$created_at >= date_trunc('week', now())$o$,
     $n$created_at >= (business_week_start((now() AT TIME ZONE 'Asia/Kolkata')::date)::timestamp AT TIME ZONE 'Asia/Kolkata')$n$),
    -- Weekly position (eligibility) window
    ('compute_weekly_ranks(date)',
     $o$_ws := date_trunc('week', _ws)::date;$o$,
     $n$_ws := business_week_start(_ws);$n$),
    ('compute_weekly_ranks(date)',
     $o$created_at <  ((_ws + 7)::timestamp AT TIME ZONE 'Asia/Kolkata')$o$,
     $n$created_at <  ((business_week_end(_ws) + 1)::timestamp AT TIME ZONE 'Asia/Kolkata')$n$),
    ('_upsert_weekly_rank(uuid,date)',
     $o$p.created_at <  ((_ws + 7)::timestamp AT TIME ZONE 'Asia/Kolkata')$o$,
     $n$p.created_at <  ((business_week_end(_ws) + 1)::timestamp AT TIME ZONE 'Asia/Kolkata')$n$),
    ('_upsert_weekly_rank(uuid,date)',
     $o$VALUES (_uid, _ws, _ws + 6, _pairs,$o$,
     $n$VALUES (_uid, _ws, business_week_end(_ws), _pairs,$n$),
    ('admin_set_rank_override(uuid,date,integer,text)',
     $o$_ws date := date_trunc('week', _week_start)::date;$o$,
     $n$_ws date := business_week_start(_week_start);$n$),
    ('admin_set_rank_override(uuid,date,integer,text)',
     $o$VALUES (_user_id, _ws, _ws + 6)$o$,
     $n$VALUES (_user_id, _ws, business_week_end(_ws))$n$),
    ('get_my_weekly_rank()',
     $o$'week_end', _ws + 6,$o$,
     $n$'week_end', business_week_end(_ws),$n$)
  ) v(fn, old_text, new_text) LOOP
    def := pg_get_functiondef(('public.' || r.fn)::regprocedure);
    n := (length(def) - length(replace(def, r.old_text, ''))) / length(r.old_text);
    IF n <> 1 THEN
      RAISE EXCEPTION 'Cut-over stopped: % is not as rehearsed (% occurrences of the week line)', r.fn, n;
    END IF;
    EXECUTE replace(def, r.old_text, r.new_text);
  END LOOP;
END $mig$;

CREATE OR REPLACE FUNCTION public.current_week_tag()
 RETURNS text LANGUAGE sql STABLE SET search_path TO 'public'
AS $function$
  SELECT business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date)
$function$;

CREATE OR REPLACE FUNCTION public.rank_week_start(_ts timestamp with time zone DEFAULT now())
 RETURNS date LANGUAGE sql STABLE SET search_path TO 'public'
AS $function$
  SELECT business_week_start((_ts AT TIME ZONE 'Asia/Kolkata')::date)
$function$;

-- ===== Part 3: weekly position rows of the open closing week end on Saturday 2 Jan 2027 =====
UPDATE public.weekly_rank_results SET week_end = DATE '2027-01-02'
 WHERE week_start = DATE '2026-12-28' AND week_end <> DATE '2027-01-02';

-- Weekly position close: Sunday 00:15 IST (was Monday 00:15 IST), for the week that just ended.
DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    PERFORM cron.schedule('weekly-ranks-finalize', '45 18 * * 6',
      'SELECT public.compute_weekly_ranks((public.rank_week_start(now()) - 1))');
  END IF;
END $cron$;

-- ROLLBACK: put each old week line back the same way (swap old/new text above), restore
-- current_week_tag()/rank_week_start() to the ISO form, re-run migrations 0032 and the
-- admin_weekly_voucher_list block of 0031, and reschedule weekly-ranks-finalize to
-- '45 18 * * 0' with (rank_week_start(now()) - 7). No rows need restoring.

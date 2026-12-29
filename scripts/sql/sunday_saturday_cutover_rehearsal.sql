-- ISOLATED REHEARSAL ONLY: throwaway local PostgreSQL with a simulated calendar, never the production database.
-- Loads a read-only copy of the installed routines, applies scripts/sql/sunday_saturday_cutover.sql to one
-- database ("new") and leaves a second one ("old") untouched, then runs the same made-up PV credits in both.
-- Run as:  psql -d old|new -v step=N -f this_file   with the server clock set to the time named in each step.
\set ON_ERROR_STOP on
SELECT :step = 1 AS s1, :step = 2 AS s2, :step = 3 AS s3, :step = 4 AS s4, :step = 5 AS s5, :step = 6 AS s6, :step = 7 AS s7 \gset
\set L '''00000000-0000-0000-0000-0000000000a1'''
\set R '''00000000-0000-0000-0000-0000000000a2'''
-- Tue 29 Dec 2026 12:00 IST (closing week): first pair at 200 + 100, then up to the weekly cap
\if :s1
  SELECT credit_pv_to_tree(:L, 200, 'T') \g /dev/null
  SELECT credit_pv_to_tree(:R, 100, 'T') \g /dev/null
  SELECT credit_pv_to_tree(:L, 20000, 'T') \g /dev/null
  SELECT credit_pv_to_tree(:R, 20000, 'T') \g /dev/null
-- Sat 2 Jan 2027 23:59:30 IST: last minute of the closing week, still capped
\elif :s2
  SELECT credit_pv_to_tree(:R, 100, 'T') \g /dev/null
-- Sun 3 Jan 2027 00:00:30 IST: first minute of the first Sunday-Saturday week
\elif :s3
  SELECT credit_pv_to_tree(:R, 100, 'T') \g /dev/null
-- Mon 4 Jan 2027 10:00 IST: same week, must NOT open a second allowance
\elif :s4
  SELECT credit_pv_to_tree(:L, 100, 'T') \g /dev/null
-- Sat 9 Jan 2027 23:59:30 IST: last minute of the week
\elif :s5
  SELECT credit_pv_to_tree(:R, 100, 'T') \g /dev/null
-- Sun 10 Jan 2027 00:00:30 IST: next week opens
\elif :s6
  SELECT credit_pv_to_tree(:L, 100, 'T') \g /dev/null
\endif

-- State digest, printed after every step (ids and timestamps left out) so "old" and "new" can be compared.
\t on
SELECT 'DIGEST ' || md5(string_agg(x, E'\n' ORDER BY x)) FROM (
  SELECT 'm|'||member_code||'|'||total_left_pv||'|'||total_right_pv||'|'||cf_left_pv||'|'||cf_right_pv||'|'||week_pv||'|'||COALESCE(last_pv_week,'')||'|'||COALESCE(weekly_income,0)||'|'||COALESCE(last_income_week,'')||'|'||COALESCE(total_matched_pairs,0)||'|'||COALESCE(pending_commission,0) x FROM mlm_members
  UNION ALL SELECT 'l|'||pairs_matched||'|'||gross_amount||'|'||admin_charge||'|'||tds_amount||'|'||net_amount||'|'||week_tag||'|'||description FROM mlm_matching_income_logs
  UNION ALL SELECT 'i|'||type||'|'||amount||'|'||status||'|'||description FROM mlm_income
  UNION ALL SELECT 'w|'||balance||'|'||total_earned FROM wallets
  UNION ALL SELECT 'p|'||pair_number||'|'||matching_ratio||'|'||commission_amount||'|'||net_amount||'|'||commission_status FROM pair_match_records
  UNION ALL SELECT 'h|'||pv_added||'|'||side||'|'||matched_pv||'|'||pairs||'|'||left_after||'|'||right_after||'|'||cf_left_after||'|'||cf_right_after||'|'||event_type||'|'||COALESCE(note,'') FROM binary_pv_history) d;
SELECT 'STATE logs=' || (SELECT count(*) FROM mlm_matching_income_logs) || ' gross=' || (SELECT COALESCE(sum(gross_amount),0) FROM mlm_matching_income_logs)
    || ' tags=' || (SELECT string_agg(DISTINCT week_tag, ',' ORDER BY week_tag) FROM mlm_matching_income_logs)
    || ' root_week=' || (SELECT last_income_week||':'||weekly_income FROM mlm_members WHERE member_code='NLTESTR')
    || ' rightsrc_week_pv=' || (SELECT COALESCE(last_pv_week,'-')||':'||week_pv FROM mlm_members WHERE member_code='NLTESTRR');
\t off

-- final checks on the "new" database, clock at Sun 10 Jan 2027 00:01 IST
\if :s7
DO $t$
DECLARE v jsonb; tot numeric := 0; net numeric := 0; d date; n int; seen text[] := '{}';
BEGIN
  -- A. Weekly cap follows Sunday-Saturday; income posted once per pair
  ASSERT (SELECT jsonb_object_agg(week_tag, g) FROM (SELECT week_tag, sum(gross_amount) g FROM mlm_matching_income_logs GROUP BY 1) x)
         = '{"2026-W53": 50000, "2027-W01": 50000, "2027-W02": 2000}'::jsonb, 'income per business week';
  ASSERT (SELECT count(*) FROM pair_match_records) = 204 AND (SELECT count(DISTINCT pair_number) FROM pair_match_records) = 204
         AND (SELECT max(pair_number) FROM pair_match_records) = 204, 'one record per pair, no duplicates';
  ASSERT (SELECT sum(amount) FROM mlm_income) = 91800 AND (SELECT sum(net_amount) FROM mlm_matching_income_logs) = 91800
         AND (SELECT balance FROM wallets WHERE user_id = '10000000-0000-0000-0000-0000000000a0') = 91800, 'income = logs = wallet (Rs.450 net per pair)';
  ASSERT (SELECT total_left_pv + cf_left_pv + total_right_pv + cf_right_pv FROM mlm_members WHERE member_code = 'NLTESTR') = 0
         AND (SELECT matched_pv_total FROM mlm_members WHERE member_code = 'NLTESTR') = 20400, 'no PV lost: 20,400 credited per leg, 20,400 matched';
  ASSERT (SELECT pg_get_functiondef('process_pv_matching(uuid,uuid,uuid,text,numeric,text)'::regprocedure)) NOT LIKE '%IYYY%', 'old week line gone';
  ASSERT NOT has_function_privilege('authenticated', 'process_pv_matching(uuid,uuid,uuid,text,numeric,text)', 'EXECUTE')
     AND NOT has_function_privilege('anon', 'credit_pv_to_tree(uuid,numeric,text)', 'EXECUTE'), 'money routines still backend only';
  RAISE NOTICE 'PASS A weekly cap, posting and PV counters on Sunday-Saturday; no duplicate or missing income';

  -- B. Vouchers: one per business week, Brought Forward 0, totals equal what was posted
  PERFORM set_config('test.uid', '10000000-0000-0000-0000-0000000000a0', false);
  FOREACH d IN ARRAY ARRAY['2026-12-29','2027-01-03','2027-01-10']::date[] LOOP
    v := get_weekly_voucher(d);
    ASSERT (v->'income'->>'brought_forward')::numeric = 0, 'Brought Forward always zero';
    ASSERT NOT (v->>'voucher_no' = ANY(seen)), 'distinct voucher number';
    seen := seen || (v->>'voucher_no'); tot := tot + (v->'income'->>'pair_matching')::numeric; net := net + (v->'income'->>'net_credited')::numeric;
  END LOOP;
  ASSERT seen = ARRAY['NLV-2026W53-NLTESTR','NLV-2027W01-NLTESTR','NLV-2027W02-NLTESTR'], 'voucher numbers';
  ASSERT tot = 102000 AND net = 91800, 'three vouchers add up to everything posted, nothing twice';
  v := get_weekly_voucher('2027-01-02');
  ASSERT v->'week'->>'start' = '2026-12-28' AND v->'week'->>'end' = '2027-01-02' AND (v->'income'->>'pair_matching')::numeric = 50000
     AND (v->'income'->>'pairs')::numeric = 100 AND (v->'income'->>'admin_charges')::numeric = 4000 AND (v->'income'->>'tds')::numeric = 1000, 'closing week voucher';
  ASSERT (v->'placement'->'left'->>'matched')::numeric = 10000 AND (v->'placement'->'left'->>'cf')::numeric = 10200 AND (v->'placement'->'right'->>'cf')::numeric = 10100, 'closing week PV';
  v := get_weekly_voucher('2027-01-09');
  ASSERT v->'week'->>'start' = '2027-01-03' AND v->'week'->>'end' = '2027-01-09' AND (v->'income'->>'pair_matching')::numeric = 50000
     AND (v->'placement'->'right'->>'matched')::numeric = 10000 AND (v->'placement'->'left'->>'cf')::numeric = 200 AND (v->'placement'->'right'->>'cf')::numeric = 300
     AND v->'member'->>'address' = '12 Gandhi Road, Salem', 'first Sunday-Saturday voucher';
  v := get_weekly_voucher('2027-01-10');
  ASSERT (v->'income'->>'pair_matching')::numeric = 2000 AND (v->'placement'->'left'->>'matched')::numeric = 400 AND (v->'placement'->'left'->>'cf')::numeric = 0, 'next week voucher';
  RAISE NOTICE 'PASS B vouchers: W53 + W01 + W02 = 102000 gross, Brought Forward 0 on each';

  -- C. Weekly position (eligibility) and dashboards use the same week
  PERFORM set_config('test.uid', '', false);
  PERFORM compute_weekly_ranks(NULL);
  PERFORM compute_weekly_ranks(rank_week_start(now()) - 1);
  PERFORM compute_weekly_ranks('2026-12-30');
  PERFORM compute_weekly_ranks('2026-12-23');
  ASSERT (SELECT jsonb_agg(jsonb_build_array(week_start, week_end, weekly_pairs) ORDER BY week_start) FROM weekly_rank_results)
         = '[["2026-12-28","2027-01-02",100],["2027-01-03","2027-01-09",100],["2027-01-10","2027-01-16",4]]'::jsonb, 'weekly positions per business week';
  ASSERT current_week_tag() = '2027-W02' AND rank_week_start(now()) = DATE '2027-01-10', 'current week helpers';
  PERFORM set_config('test.uid', '10000000-0000-0000-0000-0000000000a2', false);
  ASSERT (get_user_pv_dashboard()->>'week_pv')::numeric = 0, 'member dashboard: new week starts at zero';
  PERFORM set_config('test.uid', '10000000-0000-0000-0000-0000000000a1', false);
  ASSERT (get_user_pv_dashboard()->>'week_pv')::numeric = 100, 'member dashboard: this week PV';
  ASSERT (get_my_weekly_rank()->>'week_end') = '2027-01-16', 'member weekly position period';
  PERFORM set_config('test.uid', '20000000-0000-0000-0000-0000000000ad', false);
  ASSERT (admin_pv_dashboard()->>'weekly_pv')::numeric = 100, 'admin dashboard: this week PV';
  SELECT count(*) INTO n FROM admin_weekly_voucher_list('2027-01-05') WHERE member_code = 'NLTESTR' AND net_amount = 45000;
  ASSERT n = 1, 'admin voucher list';
  RAISE NOTICE 'PASS C weekly positions, member and admin dashboards on the same week';
  RAISE NOTICE 'ALL CUT-OVER REHEARSAL CHECKS PASSED';
END $t$;
\endif

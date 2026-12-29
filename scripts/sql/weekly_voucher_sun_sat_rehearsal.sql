-- ISOLATED REHEARSAL ONLY. Run against a throwaway local PostgreSQL, never the production database.
-- Synthetic members and figures; loads scripts/sql/weekly_voucher_sun_sat_review.sql and weekly_pv_sun_sat_review.sql.
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('test.uid', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO PUBLIC; GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC;
CREATE TYPE app_role AS ENUM ('admin','super_admin','user');
CREATE TABLE user_roles(user_id uuid, role app_role);
CREATE FUNCTION has_role(u uuid, r app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT EXISTS(SELECT 1 FROM user_roles x WHERE x.user_id = u AND x.role = r) $$;
CREATE TABLE mlm_members(id uuid PRIMARY KEY, user_id uuid, member_code text, placement_parent_id uuid, position text,
  self_pv numeric DEFAULT 0, lifetime_pv numeric DEFAULT 0, today_pv numeric DEFAULT 0, week_pv numeric DEFAULT 0, month_pv numeric DEFAULT 0,
  last_pv_date date, last_pv_week text, last_pv_month text, total_left_pv numeric DEFAULT 0, total_right_pv numeric DEFAULT 0, updated_at timestamptz);
CREATE TABLE profiles(user_id uuid, full_name text, address text);
CREATE TABLE binary_pv_history(id uuid DEFAULT gen_random_uuid(), user_id uuid, member_id uuid, pv_added numeric DEFAULT 0, side text,
  left_after numeric, right_after numeric, cf_left_after numeric, cf_right_after numeric, matched_pv numeric DEFAULT 0, event_type text, created_at timestamptz);
CREATE TABLE mlm_matching_income_logs(user_id uuid, gross_amount numeric, admin_charge numeric, tds_amount numeric, repurchase_amount numeric DEFAULT 0, pairs_matched int, created_at timestamptz);
CREATE TABLE star_bonus_status(user_id uuid, rising_credited_at timestamptz, rising_amount numeric, rising_net numeric, rising_admin numeric, rising_tds numeric,
  shining_credited_at timestamptz, shining_amount numeric, shining_net numeric, shining_admin numeric, shining_tds numeric);
CREATE TABLE repurchase_matching_income_logs(user_id uuid, gross_amount numeric, admin_charge numeric, tds_amount numeric, created_at timestamptz);
CREATE TABLE mlm_income(user_id uuid, amount numeric, type text, status text, created_at timestamptz);
CREATE TABLE withdrawal_requests(user_id uuid, amount numeric, wallet_deducted boolean, wallet_released boolean, created_at timestamptz);
CREATE TABLE payout_requests(user_id uuid, amount numeric, status text, created_at timestamptz);
CREATE TABLE mlm_commission_settings(admin_charge_percent numeric, tds_percent numeric, updated_at timestamptz);
CREATE FUNCTION process_pv_matching(uuid, uuid, uuid, text, numeric, text) RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;

\i scripts/sql/weekly_voucher_sun_sat_review.sql
\i scripts/sql/weekly_pv_sun_sat_review.sql
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Synthetic data: member A (parent), member B (left child), an admin.
INSERT INTO mlm_members(id, user_id, member_code) VALUES
 ('00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-00000000000a','NLTESTA');
INSERT INTO mlm_members(id, user_id, member_code, placement_parent_id, position) VALUES
 ('00000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','NLTESTB','00000000-0000-0000-0000-00000000000a','left');
INSERT INTO profiles VALUES ('10000000-0000-0000-0000-00000000000a','Test Member A','  12 Gandhi Road, Salem  '),
                            ('10000000-0000-0000-0000-00000000000b','Test Member B',NULL);
INSERT INTO user_roles VALUES ('20000000-0000-0000-0000-0000000000ad','admin');
INSERT INTO mlm_commission_settings VALUES (8, 2, now());

-- PV events for A (times given in India time)
INSERT INTO binary_pv_history(user_id, member_id, pv_added, side, left_after, right_after, cf_left_after, cf_right_after, matched_pv, event_type, created_at)
SELECT '10000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a', pv, side, la, ra, 0, 0, mp, ev, (ts::timestamp AT TIME ZONE 'Asia/Kolkata')
FROM (VALUES
 (100, 'left',  100,   0,   0, 'pv_credit', '2026-12-27 23:59:59'),  -- old Mon-Sun week W52
 (100, 'left',  200,   0,   0, 'pv_credit', '2027-01-02 23:59:59'),  -- closing week W53
 (100, 'right', 200, 100,   0, 'pv_credit', '2027-01-03 00:00:00'),  -- first instant of W01
 (  0, 'right', 100,   0, 100, 'pv_match',  '2027-01-03 00:00:01'),
 (300, 'left',  400,   0,   0, 'pv_credit', '2027-01-09 23:59:59'),  -- last second of W01 (Saturday)
 ( 50, 'right', 400,  50,   0, 'pv_credit', '2027-01-10 00:00:00')   -- W02
) v(pv, side, la, ra, mp, ev, ts);

-- Pair income for A: one Rs.500 pair in each of W52, W53, W01, W02
INSERT INTO mlm_matching_income_logs(user_id, gross_amount, admin_charge, tds_amount, pairs_matched, created_at)
SELECT '10000000-0000-0000-0000-00000000000a', 500, 40, 10, 1, (ts::timestamp AT TIME ZONE 'Asia/Kolkata')
FROM (VALUES ('2026-12-27 23:59:59'), ('2027-01-02 23:59:59'), ('2027-01-03 00:00:01'), ('2027-01-10 00:00:00')) v(ts);
INSERT INTO mlm_income(user_id, amount, type, status, created_at)
SELECT '10000000-0000-0000-0000-00000000000a', 450, 'pair_matching', 'credited', (ts::timestamp AT TIME ZONE 'Asia/Kolkata')
FROM (VALUES ('2026-12-27 23:59:59'), ('2027-01-02 23:59:59'), ('2027-01-03 00:00:01'), ('2027-01-10 00:00:00')) v(ts);

DO $t$
DECLARE v jsonb; n int; tot numeric := 0; d date; seen text[] := '{}';
BEGIN
  -- 1. Week helpers and cut-over
  ASSERT business_week_start('2026-12-27') = '2026-12-21' AND business_week_end('2026-12-27') = '2026-12-27' AND business_week_tag('2026-12-27') = '2026-W52', 'old week kept Monday-Sunday';
  ASSERT business_week_start('2026-12-28') = '2026-12-28' AND business_week_end('2026-12-28') = '2027-01-02' AND business_week_tag('2027-01-02') = '2026-W53', 'closing week 28 Dec - 2 Jan';
  ASSERT business_week_start('2027-01-03') = '2027-01-03' AND business_week_end('2027-01-03') = '2027-01-09' AND business_week_tag('2027-01-03') = '2027-W01', 'first Sunday week';
  ASSERT business_week_start('2027-01-09') = '2027-01-03' AND business_week_start('2027-01-10') = '2027-01-10' AND business_week_tag('2027-01-10') = '2027-W02', 'Saturday closes, Sunday opens';
  -- every day from 1 Dec 2026 to 28 Feb 2027 belongs to exactly one week, with no gap
  FOR d IN SELECT generate_series(DATE '2026-12-01', DATE '2027-02-28', '1 day')::date LOOP
    ASSERT d BETWEEN business_week_start(d) AND business_week_end(d), 'day inside its week';
    ASSERT business_week_start(business_week_end(d) + 1) = business_week_end(d) + 1, 'next week starts the day after';
  END LOOP;
  RAISE NOTICE 'PASS 1 week helpers and cut-over';

  -- 2. Member A reads own Sunday-Saturday voucher (any date in the week gives the same voucher)
  PERFORM set_config('test.uid', '10000000-0000-0000-0000-00000000000a', false);
  v := get_weekly_voucher('2027-01-09');
  ASSERT v = get_weekly_voucher('2027-01-03') AND v = get_weekly_voucher('2027-01-06'), 'same voucher for any day of the week';
  ASSERT v->'week'->>'start' = '2027-01-03' AND v->'week'->>'end' = '2027-01-09', 'period';
  ASSERT (v->'week'->>'number')::int = 1 AND (v->'week'->>'year')::int = 2027 AND v->>'voucher_no' = 'NLV-2027W01-NLTESTA', 'number';
  ASSERT v->'member'->>'address' = '12 Gandhi Road, Salem' AND v->'member'->>'name' = 'Test Member A', 'member';
  ASSERT (v->'placement'->'left'->>'actual')::numeric = 300 AND (v->'placement'->'right'->>'actual')::numeric = 100, 'actual PV in week only';
  ASSERT (v->'placement'->'left'->>'matched')::numeric = 100 AND (v->'placement'->'right'->>'matched')::numeric = 100, 'matched PV';
  ASSERT (v->'placement'->'left'->>'cf')::numeric = 400 AND (v->'placement'->'right'->>'cf')::numeric = 0, 'carry forward at Saturday close';
  ASSERT (v->'income'->>'brought_forward')::numeric = 0, 'Brought Forward always zero';
  ASSERT (v->'income'->>'pair_matching')::numeric = 500 AND (v->'income'->>'admin_charges')::numeric = 40 AND (v->'income'->>'tds')::numeric = 10, 'one pair, deducted once';
  RAISE NOTICE 'PASS 2 Sunday-Saturday voucher, boundaries at 00:00 and 23:59:59 IST';

  -- 3. Nothing omitted or duplicated across the cut-over
  FOREACH d IN ARRAY ARRAY['2026-12-27','2026-12-30','2027-01-05','2027-01-12']::date[] LOOP
    v := get_weekly_voucher(d);
    ASSERT (v->'income'->>'pair_matching')::numeric = 500, 'one pair per week ' || d;
    ASSERT NOT (v->'week'->>'tag' = ANY(seen)), 'distinct week';
    seen := seen || (v->'week'->>'tag'); tot := tot + (v->'income'->>'pair_matching')::numeric;
  END LOOP;
  ASSERT tot = 2000 AND seen = ARRAY['2026-W52','2026-W53','2027-W01','2027-W02'], 'total equals all posted income';
  v := get_weekly_voucher('2026-12-30');
  ASSERT v->'week'->>'start' = '2026-12-28' AND v->'week'->>'end' = '2027-01-02' AND (v->'placement'->'left'->>'actual')::numeric = 100, 'closing week';
  RAISE NOTICE 'PASS 3 no income omitted or duplicated: W52 + W53 + W01 + W02 = 2000';

  -- 4. Access: member cannot open another member; admin can
  v := get_weekly_voucher('2027-01-05', 'NLTESTB');
  ASSERT v->'member'->>'code' = 'NLTESTA', 'member always gets own voucher';
  PERFORM set_config('test.uid', '20000000-0000-0000-0000-0000000000ad', false);
  v := get_weekly_voucher('2027-01-05', 'nltestb');
  ASSERT v->'member'->>'code' = 'NLTESTB' AND v->'member'->>'address' = '' AND (v->'placement'->'left'->>'matched')::numeric = 0, 'admin opens any member';
  SELECT count(*) INTO n FROM admin_weekly_voucher_list('2027-01-07') WHERE member_code = 'NLTESTA' AND net_amount = 450;
  ASSERT n = 1, 'admin list uses the same week';
  ASSERT NOT has_function_privilege('anon', 'get_weekly_voucher(date,text)', 'EXECUTE'), 'anon blocked';
  ASSERT NOT has_function_privilege('authenticated', 'credit_pv_to_tree(uuid,numeric,text)', 'EXECUTE'), 'credit flow backend only';
  RAISE NOTICE 'PASS 4 access rules and admin list';

  -- 5. credit_pv_to_tree still credits through the tree and stamps the business week label
  PERFORM credit_pv_to_tree('00000000-0000-0000-0000-00000000000b', 100, 'TEST');
  ASSERT (SELECT total_left_pv FROM mlm_members WHERE member_code = 'NLTESTA') = 100, 'parent left leg credited';
  ASSERT (SELECT last_pv_week FROM mlm_members WHERE member_code = 'NLTESTB') = business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date), 'week label';
  RAISE NOTICE 'PASS 5 tree credit unchanged, week label from the business week';
  RAISE NOTICE 'ALL SUNDAY-SATURDAY REHEARSAL SCENARIOS PASSED';
END $t$;

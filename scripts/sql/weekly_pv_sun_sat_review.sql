-- APPLIED 29 Dec 2026 (week line only, live routine) via drizzle/migrations/0033_sunday_saturday_business_week.sql. The ceiling draft with Plus Out is NOT applied.
-- Sunday-to-Saturday business week for the PV credit and matching flow.
-- Requires the date helpers in scripts/sql/weekly_voucher_sun_sat_review.sql.
--
-- The week enters this flow in one place only: the week label `wk`. It decides
--   * when a member's weekly PV counter (week_pv / last_pv_week) starts again,
--   * when the weekly income used for capping (weekly_income / last_income_week) starts again,
--   * the week_tag written on each pair commission record.
-- Pair rules, PV amounts, the Rs.500 pair value, deductions, caps, wallets and payouts are not changed.
-- Stored labels are never rewritten. Until Sat 2 Jan 2027 the label is identical to today's
-- (2026-W53); from Sun 3 Jan 2027 00:00 IST it becomes 2027-W01, one day earlier than before.

-- 1. credit_pv_to_tree: full routine, identical to the live one except the `wk` line.
CREATE OR REPLACE FUNCTION public.credit_pv_to_tree(p_source_member_id uuid, p_pv numeric, p_package text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  src mlm_members%ROWTYPE;
  child mlm_members%ROWTYPE;
  cur uuid;
  side text;
  results jsonb := '[]'::jsonb;
  today date := CURRENT_DATE;
  wk text := business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date);  -- was: to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW')
  mo text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM');
BEGIN
  IF p_pv IS NULL OR p_pv <= 0 THEN RETURN jsonb_build_object('skipped','no_pv'); END IF;
  SELECT * INTO src FROM mlm_members WHERE id = p_source_member_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','source_not_found'); END IF;

  -- self PV counters
  UPDATE mlm_members SET
    self_pv = self_pv + p_pv,
    lifetime_pv = lifetime_pv + p_pv,
    today_pv = CASE WHEN last_pv_date = today THEN today_pv ELSE 0 END + p_pv,
    week_pv  = CASE WHEN last_pv_week = wk    THEN week_pv  ELSE 0 END + p_pv,
    month_pv = CASE WHEN last_pv_month = mo   THEN month_pv ELSE 0 END + p_pv,
    last_pv_date = today, last_pv_week = wk, last_pv_month = mo,
    updated_at = now()
  WHERE id = p_source_member_id;

  child := src;
  cur := src.placement_parent_id;
  WHILE cur IS NOT NULL LOOP
    side := child.position;
    IF side = 'left' THEN
      UPDATE mlm_members SET total_left_pv = total_left_pv + p_pv, updated_at = now() WHERE id = cur;
    ELSIF side = 'right' THEN
      UPDATE mlm_members SET total_right_pv = total_right_pv + p_pv, updated_at = now() WHERE id = cur;
    END IF;
    results := results || process_pv_matching(cur, src.user_id, src.id, p_package, p_pv, side);
    SELECT * INTO child FROM mlm_members WHERE id = cur;
    cur := child.placement_parent_id;
  END LOOP;

  RETURN jsonb_build_object('source', p_source_member_id, 'pv', p_pv, 'walk', results);
END $function$;

-- Same access as today: backend only.
REVOKE ALL ON FUNCTION public.credit_pv_to_tree(uuid, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_pv_to_tree(uuid, numeric, text) TO service_role;

-- 2. process_pv_matching: the routine is NOT repeated here, so that this file cannot overwrite
--    either the live version or the 10,000 PV ceiling draft (scripts/sql/weekly_pv_credit_review.sql).
--    Whichever version is approved needs exactly these line replacements and nothing else:
--
--    a) In the DECLARE block (live version and ceiling draft):
--         old:  wk text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');
--         new:  wk text := business_week_tag((now() AT TIME ZONE 'Asia/Kolkata')::date);
--
--    b) Ceiling draft only, the start of the 10,000 matched-PV week:
--         old:  week_start := (date_trunc('week', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata');
--         new:  week_start := business_week_start((now() AT TIME ZONE 'Asia/Kolkata')::date)::timestamp AT TIME ZONE 'Asia/Kolkata';
--
--    The final process_pv_matching text with these lines applied must be shown for approval
--    and rehearsed before any production change.

-- ROLLBACK DRAFT (review only): restore the single `wk` line in credit_pv_to_tree and process_pv_matching
-- to   to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW')   . No rows need restoring.

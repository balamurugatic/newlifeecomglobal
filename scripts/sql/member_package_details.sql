-- Show the package a member joined with (name, PV, amount) in team reports.
-- Read-only display change: no PV, income or wallet figures are touched.

CREATE INDEX IF NOT EXISTS epins_used_by_user_idx ON public.epins (used_by_user);

-- One place that answers "which package did this member join with, at what PV".
-- PV and amount come from the E-PIN used at joining; the name from Package Master.
CREATE OR REPLACE FUNCTION public.member_package_info(p_user_id uuid, p_join_package text)
RETURNS TABLE(name text, pv numeric, amount numeric, purchased_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT
    coalesce(pk.name, nullif(e.package_type, ''),
             CASE WHEN p_join_package ~ '^[0-9a-fA-F-]{36}$' THEN NULL ELSE nullif(p_join_package, '') END),
    coalesce(nullif(e.package_pv, 0), pk.total_pv, public.get_package_pv(p_join_package), 0)::numeric,
    coalesce(nullif(e.package_amount, 0), pk.invoice_amount, pk.total_dp, 0)::numeric,
    e.used_at
  FROM (SELECT 1) x
  LEFT JOIN LATERAL (
    SELECT ep.package_type, ep.package_pv, ep.package_amount, ep.used_at
      FROM public.epins ep
     WHERE ep.used_by_user = p_user_id AND ep.status = 'used'
     ORDER BY ep.used_at DESC NULLS LAST LIMIT 1) e ON true
  LEFT JOIN public.packages pk ON pk.id::text = p_join_package;
$fn$;
REVOKE ALL ON FUNCTION public.member_package_info(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_package_info(uuid, text) TO service_role;

DO $do$
DECLARE d text; n text;
BEGIN
  -- Weekly team joinings: the old lookup compared the package id with a price.
  SELECT pg_get_functiondef(p.oid) INTO d FROM pg_proc p
   WHERE p.oid = 'public.get_weekly_team_joinings(uuid,timestamptz,timestamptz)'::regprocedure;
  n := replace(d, $a$LEFT JOIN mlm_packages pk ON pk.amount = NULLIF(lt.join_package,'')::numeric$a$,
                  $a$LEFT JOIN LATERAL public.member_package_info(lt.user_id, lt.join_package) pk ON true$a$);
  n := replace(n, $a$LEFT JOIN mlm_packages pk ON pk.amount = NULLIF(rt.join_package,'')::numeric$a$,
                  $a$LEFT JOIN LATERAL public.member_package_info(rt.user_id, rt.join_package) pk ON true$a$);
  IF n = d OR n LIKE '%mlm_packages%' THEN RAISE EXCEPTION 'get_weekly_team_joinings is not as expected'; END IF;
  EXECUTE n;

  -- Direct referrals list: package name with its PV instead of an internal id.
  SELECT pg_get_functiondef(p.oid) INTO d FROM pg_proc p
   WHERE p.oid = 'public.get_my_direct_referrals()'::regprocedure;
  n := replace(d, $a$m.join_package,$a$,
    $a$(SELECT i.name || CASE WHEN i.pv > 0 THEN ' (' || trim(trailing '.' from to_char(i.pv, 'FM999999990.##')) || ' PV)' ELSE '' END
          FROM public.member_package_info(m.user_id, m.join_package) i),$a$);
  IF n = d THEN RAISE EXCEPTION 'get_my_direct_referrals is not as expected'; END IF;
  EXECUTE n;

  -- Downlines: package name, joining PV, and filter by package name.
  SELECT pg_get_functiondef(p.oid) INTO d FROM pg_proc p
   WHERE p.proname = 'get_downlines' AND p.pronamespace = 'public'::regnamespace;
  n := replace(d, $a$FROM t JOIN mlm_members m ON m.id = t.id$a$,
                  $a$FROM t JOIN mlm_members m ON m.id = t.id
    LEFT JOIN LATERAL public.member_package_info(m.user_id, m.join_package) pinfo ON true$a$);
  n := replace(n, $a$m.join_package AS pkg$a$, $a$pinfo.name AS pkg$a$);
  n := replace(n, $a$get_package_pv(m.join_package) AS ppv$a$, $a$pinfo.pv AS ppv$a$);
  n := replace(n, $a$m.join_package ILIKE p_package$a$, $a$pinfo.name ILIKE '%'||p_package||'%'$a$);
  IF n NOT LIKE '%pinfo.name AS pkg%' OR n NOT LIKE '%pinfo.pv AS ppv%' OR n NOT LIKE '%pinfo ON true%'
     OR n LIKE '%m.join_package ILIKE%' THEN
    RAISE EXCEPTION 'get_downlines is not as expected';
  END IF;
  EXECUTE n;
END $do$;

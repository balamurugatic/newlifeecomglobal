CREATE OR REPLACE FUNCTION public.get_my_direct_referrals()
RETURNS TABLE(
  member_code text,
  full_name text,
  joining_date timestamp with time zone,
  package text,
  account_status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_member_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT id INTO v_member_id
  FROM public.mlm_members
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF v_member_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    m.member_code,
    COALESCE(p.full_name, ''),
    m.created_at,
    m.join_package,
    m.status
  FROM public.mlm_members m
  LEFT JOIN public.profiles p ON p.user_id = m.user_id
  WHERE m.sponsor_id = v_member_id
  ORDER BY m.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_member_dashboard_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_member_id uuid;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT id INTO v_member_id
  FROM public.mlm_members
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF v_member_id IS NULL THEN
    RETURN jsonb_build_object(
      'total_direct_referrals', 0,
      'total_team_members', 0,
      'total_direct_sales', 0,
      'total_team_sales', 0,
      'total_active_members', 0,
      'total_inactive_members', 0
    );
  END IF;

  WITH RECURSIVE team AS (
    SELECT
      m.id,
      m.user_id,
      m.status,
      1 AS depth,
      ARRAY[m.id] AS path
    FROM public.mlm_members m
    WHERE m.sponsor_id = v_member_id

    UNION ALL

    SELECT
      m.id,
      m.user_id,
      m.status,
      t.depth + 1,
      t.path || m.id
    FROM public.mlm_members m
    JOIN team t ON m.sponsor_id = t.id
    WHERE NOT m.id = ANY(t.path)
  ),
  eligible_orders AS (
    SELECT DISTINCT o.id, o.user_id, o.total
    FROM public.orders o
    WHERE o.payment_status = 'paid'
      AND lower(COALESCE(o.order_status, '')) NOT IN ('cancelled', 'canceled', 'failed', 'refunded')
  )
  SELECT jsonb_build_object(
    'total_direct_referrals', (SELECT count(*) FROM team WHERE depth = 1),
    'total_team_members', (SELECT count(*) FROM team),
    'total_direct_sales', COALESCE((
      SELECT sum(e.total)
      FROM eligible_orders e
      JOIN team t ON t.user_id = e.user_id
      WHERE t.depth = 1
    ), 0),
    'total_team_sales', COALESCE((
      SELECT sum(e.total)
      FROM eligible_orders e
      JOIN team t ON t.user_id = e.user_id
    ), 0),
    'total_active_members', (SELECT count(*) FROM team WHERE status = 'active'),
    'total_inactive_members', (SELECT count(*) FROM team WHERE status IS DISTINCT FROM 'active')
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_direct_referrals() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_member_dashboard_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_direct_referrals() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_member_dashboard_metrics() TO authenticated;

COMMENT ON FUNCTION public.get_my_direct_referrals() IS 'Returns only Level 1 members whose sponsor_id belongs to the signed-in member.';
COMMENT ON FUNCTION public.get_member_dashboard_metrics() IS 'Live sponsor-lineage member counts and distinct eligible paid-order sales for the signed-in member only.';
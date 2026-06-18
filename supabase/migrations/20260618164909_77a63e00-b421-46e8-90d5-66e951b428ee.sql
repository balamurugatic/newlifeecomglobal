CREATE OR REPLACE FUNCTION public.get_weekly_team_joinings(p_member_id uuid, p_start timestamptz, p_end timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_left jsonb;
  v_right jsonb;
  v_left_total numeric := 0;
  v_right_total numeric := 0;
  v_left_pv numeric := 0;
  v_right_pv numeric := 0;
  v_left_count int := 0;
  v_right_count int := 0;
BEGIN
  WITH RECURSIVE left_tree AS (
    SELECT m.* FROM mlm_members m WHERE m.placement_parent_id = p_member_id AND m.position = 'left'
    UNION ALL
    SELECT m.* FROM mlm_members m JOIN left_tree lt ON m.placement_parent_id = lt.id
  ),
  filtered AS (
    SELECT lt.*, p.full_name, sp.member_code AS sponsor_code,
      COALESCE(pk.amount, 0) AS pkg_amount, COALESCE(pk.pv, 0) AS pkg_pv, pk.name AS pkg_name
    FROM left_tree lt
    LEFT JOIN profiles p ON p.user_id = lt.user_id
    LEFT JOIN mlm_members sp ON sp.id = lt.sponsor_id
    LEFT JOIN mlm_packages pk ON pk.amount = NULLIF(lt.join_package,'')::numeric
    WHERE lt.created_at >= p_start AND lt.created_at < p_end
  )
  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'member_code', member_code, 'name', full_name, 'sponsor_code', sponsor_code,
      'joined_at', created_at, 'package_name', pkg_name, 'package_amount', pkg_amount,
      'pv', pkg_pv, 'status', status
    ) ORDER BY created_at), '[]'::jsonb),
    COALESCE(SUM(pkg_amount), 0), COALESCE(SUM(pkg_pv), 0), COUNT(*)
  INTO v_left, v_left_total, v_left_pv, v_left_count FROM filtered;

  WITH RECURSIVE right_tree AS (
    SELECT m.* FROM mlm_members m WHERE m.placement_parent_id = p_member_id AND m.position = 'right'
    UNION ALL
    SELECT m.* FROM mlm_members m JOIN right_tree rt ON m.placement_parent_id = rt.id
  ),
  filtered AS (
    SELECT rt.*, p.full_name, sp.member_code AS sponsor_code,
      COALESCE(pk.amount, 0) AS pkg_amount, COALESCE(pk.pv, 0) AS pkg_pv, pk.name AS pkg_name
    FROM right_tree rt
    LEFT JOIN profiles p ON p.user_id = rt.user_id
    LEFT JOIN mlm_members sp ON sp.id = rt.sponsor_id
    LEFT JOIN mlm_packages pk ON pk.amount = NULLIF(rt.join_package,'')::numeric
    WHERE rt.created_at >= p_start AND rt.created_at < p_end
  )
  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'member_code', member_code, 'name', full_name, 'sponsor_code', sponsor_code,
      'joined_at', created_at, 'package_name', pkg_name, 'package_amount', pkg_amount,
      'pv', pkg_pv, 'status', status
    ) ORDER BY created_at), '[]'::jsonb),
    COALESCE(SUM(pkg_amount), 0), COALESCE(SUM(pkg_pv), 0), COUNT(*)
  INTO v_right, v_right_total, v_right_pv, v_right_count FROM filtered;

  RETURN jsonb_build_object(
    'left', jsonb_build_object('members', v_left, 'count', v_left_count, 'total_amount', v_left_total, 'total_pv', v_left_pv),
    'right', jsonb_build_object('members', v_right, 'count', v_right_count, 'total_amount', v_right_total, 'total_pv', v_right_pv),
    'total_new_joinings', v_left_count + v_right_count
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_weekly_team_joinings(uuid, timestamptz, timestamptz) TO authenticated, service_role;
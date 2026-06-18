CREATE OR REPLACE FUNCTION public.get_team_business_summary(
  p_member_id uuid,
  p_start timestamptz,
  p_end timestamptz
) RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
  v_left jsonb;
  v_right jsonb;
BEGIN
  WITH RECURSIVE left_tree AS (
    SELECT id, user_id FROM mlm_members WHERE placement_parent_id = p_member_id AND position = 'left'
    UNION ALL
    SELECT m.id, m.user_id FROM mlm_members m JOIN left_tree lt ON m.placement_parent_id = lt.id
  ),
  joinings AS (
    SELECT COUNT(*) AS new_joinings
    FROM mlm_members m
    WHERE m.id IN (SELECT id FROM left_tree)
      AND m.created_at >= p_start AND m.created_at < p_end
  ),
  ord AS (
    SELECT
      COUNT(*) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)) AS product_orders,
      COUNT(*) FILTER (WHERE COALESCE(o.is_repurchase,false))     AS repurchase_orders,
      COALESCE(SUM(o.total) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)), 0) AS product_turnover,
      COALESCE(SUM(o.total) FILTER (WHERE COALESCE(o.is_repurchase,false)), 0)     AS repurchase_turnover,
      COALESCE(SUM(o.total_pv) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)), 0) AS product_pv,
      COALESCE(SUM(o.total_pv) FILTER (WHERE COALESCE(o.is_repurchase,false)), 0)     AS repurchase_pv
    FROM orders o
    WHERE o.payment_status = 'paid'
      AND o.user_id IN (SELECT user_id FROM left_tree WHERE user_id IS NOT NULL)
      AND o.created_at >= p_start AND o.created_at < p_end
  )
  SELECT jsonb_build_object(
    'team_size', (SELECT COUNT(*) FROM left_tree),
    'new_joinings', (SELECT new_joinings FROM joinings),
    'product_orders', ord.product_orders,
    'product_turnover', ord.product_turnover,
    'product_pv', ord.product_pv,
    'repurchase_orders', ord.repurchase_orders,
    'repurchase_turnover', ord.repurchase_turnover,
    'repurchase_pv', ord.repurchase_pv,
    'total_turnover', ord.product_turnover + ord.repurchase_turnover,
    'total_pv', ord.product_pv + ord.repurchase_pv
  ) INTO v_left FROM ord;

  WITH RECURSIVE right_tree AS (
    SELECT id, user_id FROM mlm_members WHERE placement_parent_id = p_member_id AND position = 'right'
    UNION ALL
    SELECT m.id, m.user_id FROM mlm_members m JOIN right_tree rt ON m.placement_parent_id = rt.id
  ),
  joinings AS (
    SELECT COUNT(*) AS new_joinings
    FROM mlm_members m
    WHERE m.id IN (SELECT id FROM right_tree)
      AND m.created_at >= p_start AND m.created_at < p_end
  ),
  ord AS (
    SELECT
      COUNT(*) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)) AS product_orders,
      COUNT(*) FILTER (WHERE COALESCE(o.is_repurchase,false))     AS repurchase_orders,
      COALESCE(SUM(o.total) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)), 0) AS product_turnover,
      COALESCE(SUM(o.total) FILTER (WHERE COALESCE(o.is_repurchase,false)), 0)     AS repurchase_turnover,
      COALESCE(SUM(o.total_pv) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)), 0) AS product_pv,
      COALESCE(SUM(o.total_pv) FILTER (WHERE COALESCE(o.is_repurchase,false)), 0)     AS repurchase_pv
    FROM orders o
    WHERE o.payment_status = 'paid'
      AND o.user_id IN (SELECT user_id FROM right_tree WHERE user_id IS NOT NULL)
      AND o.created_at >= p_start AND o.created_at < p_end
  )
  SELECT jsonb_build_object(
    'team_size', (SELECT COUNT(*) FROM right_tree),
    'new_joinings', (SELECT new_joinings FROM joinings),
    'product_orders', ord.product_orders,
    'product_turnover', ord.product_turnover,
    'product_pv', ord.product_pv,
    'repurchase_orders', ord.repurchase_orders,
    'repurchase_turnover', ord.repurchase_turnover,
    'repurchase_pv', ord.repurchase_pv,
    'total_turnover', ord.product_turnover + ord.repurchase_turnover,
    'total_pv', ord.product_pv + ord.repurchase_pv
  ) INTO v_right FROM ord;

  v_result := jsonb_build_object(
    'left', v_left,
    'right', v_right,
    'totals', jsonb_build_object(
      'team_size', (v_left->>'team_size')::int + (v_right->>'team_size')::int,
      'new_joinings', (v_left->>'new_joinings')::int + (v_right->>'new_joinings')::int,
      'turnover', (v_left->>'total_turnover')::numeric + (v_right->>'total_turnover')::numeric,
      'pv', (v_left->>'total_pv')::numeric + (v_right->>'total_pv')::numeric,
      'repurchase_turnover', (v_left->>'repurchase_turnover')::numeric + (v_right->>'repurchase_turnover')::numeric,
      'repurchase_pv', (v_left->>'repurchase_pv')::numeric + (v_right->>'repurchase_pv')::numeric
    )
  );
  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_team_business_summary(uuid, timestamptz, timestamptz) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_user_income_summary(
  p_user_id uuid,
  p_start timestamptz,
  p_end timestamptz
) RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'total', COALESCE(SUM(amount), 0),
    'by_type', COALESCE(jsonb_object_agg(type, amt) FILTER (WHERE type IS NOT NULL), '{}'::jsonb)
  )
  FROM (
    SELECT type, SUM(amount) AS amt
    FROM mlm_income
    WHERE user_id = p_user_id
      AND created_at >= p_start AND created_at < p_end
    GROUP BY type
  ) t
  CROSS JOIN (
    SELECT SUM(amount) AS amount FROM mlm_income
    WHERE user_id = p_user_id AND created_at >= p_start AND created_at < p_end
  ) s;
$$;

GRANT EXECUTE ON FUNCTION public.get_user_income_summary(uuid, timestamptz, timestamptz) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.admin_recredit_order_pv(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
DECLARE
  v_buyer uuid;
  v_member_id uuid;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF NOT public.admin_2fa_satisfied() THEN
    RAISE EXCEPTION 'Two-step verification required';
  END IF;

  SELECT o.user_id INTO v_buyer FROM public.orders o WHERE o.id = p_order_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  IF v_buyer IS NOT NULL THEN
    IF v_buyer = auth.uid() THEN
      RAISE EXCEPTION 'Admins cannot credit PV for their own order';
    END IF;
    SELECT m.id INTO v_member_id FROM public.mlm_members m WHERE m.user_id = v_buyer;
    IF v_member_id IS NOT NULL AND EXISTS (
      WITH RECURSIVE up AS (
        SELECT placement_parent_id AS pid, 1 AS d FROM public.mlm_members WHERE id = v_member_id
        UNION ALL
        SELECT mm.placement_parent_id, up.d + 1 FROM public.mlm_members mm JOIN up ON mm.id = up.pid WHERE up.d < 10000
      ) SELECT 1 FROM up JOIN public.mlm_members a ON a.id = up.pid WHERE a.user_id = auth.uid()
    ) THEN
      RAISE EXCEPTION 'Admins cannot credit PV in their own team';
    END IF;
  END IF;

  v_result := public.credit_order_pv(p_order_id);
  PERFORM public.log_admin_action('recredit_order_pv', 'order', p_order_id::text, v_result);
  RETURN v_result;
END;
$fn$;

REVOKE ALL ON FUNCTION public.admin_recredit_order_pv(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_recredit_order_pv(uuid) TO authenticated, service_role;
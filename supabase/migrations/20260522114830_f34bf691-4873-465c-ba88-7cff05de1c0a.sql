
-- Product PV / distributor pricing fields
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS pv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS distributor_price numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS repurchase_pv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stock_quantity integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;

-- Track that PV was credited once per order
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS pv_credited boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS total_pv numeric NOT NULL DEFAULT 0;

-- Credit PV from a paid order into the buyer's upline binary tree and
-- trigger pair matching for every ancestor. Idempotent via orders.pv_credited.
CREATE OR REPLACE FUNCTION public.credit_order_pv(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_order      orders%ROWTYPE;
  v_member     mlm_members%ROWTYPE;
  v_total_pv   numeric := 0;
  v_current    uuid;
  v_ancestor   mlm_members%ROWTYPE;
  v_match      jsonb;
  v_results    jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_order.pv_credited THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'already_credited');
  END IF;
  IF v_order.payment_status <> 'paid' THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'not_paid');
  END IF;
  IF v_order.user_id IS NULL THEN
    UPDATE orders SET pv_credited = true WHERE id = p_order_id;
    RETURN jsonb_build_object('skipped', true, 'reason', 'guest_order');
  END IF;

  -- Buyer must be an active MLM member to earn PV
  SELECT * INTO v_member FROM mlm_members
    WHERE user_id = v_order.user_id AND status = 'active';
  IF NOT FOUND THEN
    UPDATE orders SET pv_credited = true WHERE id = p_order_id;
    RETURN jsonb_build_object('skipped', true, 'reason', 'not_distributor');
  END IF;

  -- Sum PV across line items (qty * product.pv)
  SELECT COALESCE(SUM(oi.quantity * COALESCE(p.pv, 0)), 0)
    INTO v_total_pv
    FROM order_items oi
    LEFT JOIN products p ON p.id = oi.product_id
   WHERE oi.order_id = p_order_id;

  IF v_total_pv <= 0 THEN
    UPDATE orders SET pv_credited = true, total_pv = 0 WHERE id = p_order_id;
    RETURN jsonb_build_object('skipped', true, 'reason', 'zero_pv');
  END IF;

  -- Push BV up the tree (uses the buyer's leg under each ancestor)
  PERFORM add_bv_to_tree(v_member.id, v_total_pv);

  UPDATE orders
     SET pv_credited = true, total_pv = v_total_pv
   WHERE id = p_order_id;

  -- Trigger pair matching for every ancestor walking upward
  v_current := v_member.placement_parent_id;
  WHILE v_current IS NOT NULL LOOP
    SELECT * INTO v_ancestor FROM mlm_members WHERE id = v_current;
    EXIT WHEN NOT FOUND;
    v_match := process_binary_matching(v_ancestor.id);
    v_results := v_results || jsonb_build_object('member_id', v_ancestor.id, 'result', v_match);
    v_current := v_ancestor.placement_parent_id;
  END LOOP;

  -- Optional direct-referral credit on product order
  PERFORM credit_direct_referral(
    v_order.user_id, 'product_order', p_order_id,
    COALESCE(v_member.join_package, 'order'), v_order.total
  );

  RETURN jsonb_build_object(
    'credited', true,
    'total_pv', v_total_pv,
    'matched', v_results
  );
END;
$$;

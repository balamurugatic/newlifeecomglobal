
CREATE OR REPLACE FUNCTION public.credit_order_repurchase_pv(p_order_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  o orders%ROWTYPE; mb mlm_members%ROWTYPE; tpv numeric:=0; cur uuid; anc mlm_members%ROWTYPE; res jsonb:='[]'::jsonb;
BEGIN
  SELECT * INTO o FROM orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF o.pv_credited THEN RETURN jsonb_build_object('skipped','already'); END IF;
  IF o.payment_status<>'paid' THEN RETURN jsonb_build_object('skipped','not_paid'); END IF;
  IF NOT COALESCE(o.is_repurchase,false) THEN RETURN jsonb_build_object('skipped','not_repurchase'); END IF;
  IF o.user_id IS NULL THEN UPDATE orders SET pv_credited=true WHERE id=p_order_id; RETURN jsonb_build_object('skipped','guest'); END IF;
  SELECT * INTO mb FROM mlm_members WHERE user_id=o.user_id AND status='active';
  IF NOT FOUND THEN UPDATE orders SET pv_credited=true WHERE id=p_order_id; RETURN jsonb_build_object('skipped','not_member'); END IF;
  SELECT COALESCE(SUM(oi.quantity*COALESCE(p.pv,0)),0) INTO tpv
    FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=p_order_id;
  IF tpv<=0 THEN UPDATE orders SET pv_credited=true, total_pv=0 WHERE id=p_order_id; RETURN jsonb_build_object('skipped','zero_pv'); END IF;
  PERFORM add_repurchase_pv_to_tree(mb.id, tpv);
  UPDATE orders SET pv_credited=true, total_pv=tpv WHERE id=p_order_id;
  cur := mb.placement_parent_id;
  WHILE cur IS NOT NULL LOOP
    SELECT * INTO anc FROM mlm_members WHERE id=cur; EXIT WHEN NOT FOUND;
    res := res || jsonb_build_object('member_id',anc.id,'result',process_repurchase_matching(anc.id));
    cur := anc.placement_parent_id;
  END LOOP;
  RETURN jsonb_build_object('credited',true,'total_pv',tpv,'matched',res);
END; $$;


CREATE OR REPLACE FUNCTION public.add_repurchase_pv_to_tree(p_member_id uuid, p_pv numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_current mlm_members%ROWTYPE; v_parent mlm_members%ROWTYPE;
BEGIN
  SELECT * INTO v_current FROM mlm_members WHERE id = p_member_id;
  IF NOT FOUND THEN RETURN; END IF;
  WHILE v_current.placement_parent_id IS NOT NULL LOOP
    SELECT * INTO v_parent FROM mlm_members WHERE id = v_current.placement_parent_id;
    IF NOT FOUND THEN EXIT; END IF;
    IF v_current.position = 'left' THEN
      UPDATE mlm_members SET repurchase_left_pv = repurchase_left_pv + p_pv, updated_at = now() WHERE id = v_parent.id;
    ELSIF v_current.position = 'right' THEN
      UPDATE mlm_members SET repurchase_right_pv = repurchase_right_pv + p_pv, updated_at = now() WHERE id = v_parent.id;
    END IF;
    v_current := v_parent;
  END LOOP;
END; $$;

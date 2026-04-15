
-- Function to check if a position is available under a sponsor
CREATE OR REPLACE FUNCTION public.check_position_available(p_sponsor_member_id uuid, p_position text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM mlm_members
    WHERE placement_parent_id = p_sponsor_member_id AND position = p_position
  )
$$;

-- Function to get sponsor tree info for preview
CREATE OR REPLACE FUNCTION public.get_sponsor_tree_preview(p_sponsor_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sponsor mlm_members%ROWTYPE;
  v_left_child jsonb := null;
  v_right_child jsonb := null;
  v_left_count integer := 0;
  v_right_count integer := 0;
  v_left_available boolean;
  v_right_available boolean;
BEGIN
  SELECT * INTO v_sponsor FROM mlm_members WHERE id = p_sponsor_member_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Sponsor not found');
  END IF;

  -- Check direct position availability
  v_left_available := NOT EXISTS (SELECT 1 FROM mlm_members WHERE placement_parent_id = p_sponsor_member_id AND position = 'left');
  v_right_available := NOT EXISTS (SELECT 1 FROM mlm_members WHERE placement_parent_id = p_sponsor_member_id AND position = 'right');

  -- Get left child info
  IF NOT v_left_available THEN
    SELECT jsonb_build_object(
      'id', m.id, 'user_id', m.user_id, 'name', COALESCE(p.full_name, 'Member'),
      'package', m.join_package, 'status', m.status
    ) INTO v_left_child
    FROM mlm_members m LEFT JOIN profiles p ON p.user_id = m.user_id
    WHERE m.placement_parent_id = p_sponsor_member_id AND m.position = 'left';
  END IF;

  -- Get right child info
  IF NOT v_right_available THEN
    SELECT jsonb_build_object(
      'id', m.id, 'user_id', m.user_id, 'name', COALESCE(p.full_name, 'Member'),
      'package', m.join_package, 'status', m.status
    ) INTO v_right_child
    FROM mlm_members m LEFT JOIN profiles p ON p.user_id = m.user_id
    WHERE m.placement_parent_id = p_sponsor_member_id AND m.position = 'right';
  END IF;

  -- Count team sizes
  WITH RECURSIVE left_tree AS (
    SELECT id FROM mlm_members WHERE placement_parent_id = p_sponsor_member_id AND position = 'left'
    UNION ALL
    SELECT m.id FROM mlm_members m JOIN left_tree lt ON m.placement_parent_id = lt.id
  )
  SELECT COUNT(*) INTO v_left_count FROM left_tree;

  WITH RECURSIVE right_tree AS (
    SELECT id FROM mlm_members WHERE placement_parent_id = p_sponsor_member_id AND position = 'right'
    UNION ALL
    SELECT m.id FROM mlm_members m JOIN right_tree rt ON m.placement_parent_id = rt.id
  )
  SELECT COUNT(*) INTO v_right_count FROM right_tree;

  RETURN jsonb_build_object(
    'sponsor_id', v_sponsor.id,
    'sponsor_user_id', v_sponsor.user_id,
    'left_available', v_left_available,
    'right_available', v_right_available,
    'left_child', v_left_child,
    'right_child', v_right_child,
    'left_count', v_left_count,
    'right_count', v_right_count
  );
END;
$$;

-- Update auto_place_member to support preferred position with spillover
CREATE OR REPLACE FUNCTION public.auto_place_member(p_sponsor_id uuid, p_user_id uuid, p_package text, p_preferred_position text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent_id uuid;
  v_position text;
  v_bv numeric;
  v_new_id uuid;
  v_queue uuid[];
  v_current uuid;
  v_left_child uuid;
  v_right_child uuid;
BEGIN
  -- Prevent duplicate
  IF EXISTS (SELECT 1 FROM mlm_members WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'User already has an MLM membership';
  END IF;

  -- Determine BV from package
  IF p_package = '9999' OR p_package = 'Gold' THEN
    SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'bv_9999'), 10000) INTO v_bv;
  ELSE
    SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'bv_4999'), 5000) INTO v_bv;
  END IF;

  -- If preferred position specified, try direct placement under sponsor first
  IF p_preferred_position IN ('left', 'right') THEN
    -- Check if direct position is available under sponsor
    IF NOT EXISTS (SELECT 1 FROM mlm_members WHERE placement_parent_id = p_sponsor_id AND position = p_preferred_position) THEN
      v_parent_id := p_sponsor_id;
      v_position := p_preferred_position;
    ELSE
      -- Spillover: BFS down the preferred leg to find first open spot
      SELECT id INTO v_left_child FROM mlm_members WHERE placement_parent_id = p_sponsor_id AND position = p_preferred_position;
      v_queue := ARRAY[v_left_child];

      WHILE array_length(v_queue, 1) > 0 LOOP
        v_current := v_queue[1];
        v_queue := v_queue[2:];

        SELECT id INTO v_left_child FROM mlm_members WHERE placement_parent_id = v_current AND position = 'left';
        IF NOT FOUND THEN
          v_parent_id := v_current;
          v_position := 'left';
          EXIT;
        END IF;

        SELECT id INTO v_right_child FROM mlm_members WHERE placement_parent_id = v_current AND position = 'right';
        IF NOT FOUND THEN
          v_parent_id := v_current;
          v_position := 'right';
          EXIT;
        END IF;

        v_queue := v_queue || v_left_child || v_right_child;
      END LOOP;
    END IF;
  END IF;

  -- Fallback: auto placement (BFS from sponsor)
  IF v_parent_id IS NULL THEN
    v_queue := ARRAY[p_sponsor_id];
    WHILE array_length(v_queue, 1) > 0 LOOP
      v_current := v_queue[1];
      v_queue := v_queue[2:];

      SELECT id INTO v_left_child FROM mlm_members WHERE placement_parent_id = v_current AND position = 'left';
      IF NOT FOUND THEN
        v_parent_id := v_current;
        v_position := 'left';
        EXIT;
      END IF;

      SELECT id INTO v_right_child FROM mlm_members WHERE placement_parent_id = v_current AND position = 'right';
      IF NOT FOUND THEN
        v_parent_id := v_current;
        v_position := 'right';
        EXIT;
      END IF;

      v_queue := v_queue || v_left_child || v_right_child;
    END LOOP;
  END IF;

  IF v_parent_id IS NULL THEN
    RAISE EXCEPTION 'Could not find placement position';
  END IF;

  -- Insert new member
  INSERT INTO mlm_members (user_id, sponsor_id, placement_parent_id, position, join_package, status)
  VALUES (p_user_id, p_sponsor_id, v_parent_id, v_position, p_package, 'active')
  RETURNING id INTO v_new_id;

  -- Add BV to upline tree
  PERFORM add_bv_to_tree(v_new_id, v_bv);

  RETURN v_new_id;
END;
$$;

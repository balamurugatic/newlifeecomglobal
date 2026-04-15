
-- Sequence for member codes starting at 1000
CREATE SEQUENCE IF NOT EXISTS mlm_member_code_seq START WITH 1000;

-- Add member_code column
ALTER TABLE public.mlm_members ADD COLUMN IF NOT EXISTS member_code text UNIQUE;

-- Function to auto-generate member code
CREATE OR REPLACE FUNCTION public.generate_member_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.member_code IS NULL THEN
    NEW.member_code := 'NL' || nextval('mlm_member_code_seq')::text;
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger
CREATE TRIGGER set_member_code
BEFORE INSERT ON public.mlm_members
FOR EACH ROW
EXECUTE FUNCTION public.generate_member_code();

-- Set admin's code to NL1000
UPDATE public.mlm_members 
SET member_code = 'NL1000' 
WHERE sponsor_id IS NULL AND position IS NULL AND member_code IS NULL;

-- Advance sequence past 1000
SELECT setval('mlm_member_code_seq', 1000);

-- Update get_sponsor_tree_preview to include member_code
CREATE OR REPLACE FUNCTION public.get_sponsor_tree_preview(p_sponsor_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = 'public'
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

  v_left_available := NOT EXISTS (SELECT 1 FROM mlm_members WHERE placement_parent_id = p_sponsor_member_id AND position = 'left');
  v_right_available := NOT EXISTS (SELECT 1 FROM mlm_members WHERE placement_parent_id = p_sponsor_member_id AND position = 'right');

  IF NOT v_left_available THEN
    SELECT jsonb_build_object(
      'id', m.id, 'user_id', m.user_id, 'name', COALESCE(p.full_name, 'Member'),
      'package', m.join_package, 'status', m.status, 'member_code', m.member_code
    ) INTO v_left_child
    FROM mlm_members m LEFT JOIN profiles p ON p.user_id = m.user_id
    WHERE m.placement_parent_id = p_sponsor_member_id AND m.position = 'left';
  END IF;

  IF NOT v_right_available THEN
    SELECT jsonb_build_object(
      'id', m.id, 'user_id', m.user_id, 'name', COALESCE(p.full_name, 'Member'),
      'package', m.join_package, 'status', m.status, 'member_code', m.member_code
    ) INTO v_right_child
    FROM mlm_members m LEFT JOIN profiles p ON p.user_id = m.user_id
    WHERE m.placement_parent_id = p_sponsor_member_id AND m.position = 'right';
  END IF;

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
    'sponsor_member_code', v_sponsor.member_code,
    'left_available', v_left_available,
    'right_available', v_right_available,
    'left_child', v_left_child,
    'right_child', v_right_child,
    'left_count', v_left_count,
    'right_count', v_right_count
  );
END;
$$;

-- Allow sponsor lookup by member_code (anon needs this for signup)
-- Already have anon SELECT on mlm_members, so member_code is accessible

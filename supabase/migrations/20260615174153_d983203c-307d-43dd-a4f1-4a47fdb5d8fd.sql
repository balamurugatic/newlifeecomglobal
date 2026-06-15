
-- 1) New member code generator: NL + 6 random alphanum + YYMMDD, unique
CREATE OR REPLACE FUNCTION public.generate_member_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_code text;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_rand text;
  v_date text;
  v_attempt int := 0;
BEGIN
  IF NEW.member_code IS NOT NULL AND NEW.member_code <> '' THEN
    RETURN NEW;
  END IF;

  v_date := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYMMDD');

  LOOP
    v_rand := '';
    FOR i IN 1..6 LOOP
      v_rand := v_rand || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    END LOOP;
    v_code := 'NL' || v_rand || v_date;

    IF NOT EXISTS (SELECT 1 FROM public.mlm_members WHERE member_code = v_code) THEN
      NEW.member_code := v_code;
      RETURN NEW;
    END IF;

    v_attempt := v_attempt + 1;
    IF v_attempt > 25 THEN
      RAISE EXCEPTION 'Could not generate unique member code after 25 attempts';
    END IF;
  END LOOP;
END;
$$;

-- Ensure trigger exists on insert
DROP TRIGGER IF EXISTS trg_generate_member_code ON public.mlm_members;
CREATE TRIGGER trg_generate_member_code
BEFORE INSERT ON public.mlm_members
FOR EACH ROW
EXECUTE FUNCTION public.generate_member_code();

-- 2) Extend auto_place_member to support any package code via mlm_packages lookup
CREATE OR REPLACE FUNCTION public.auto_place_member(
  p_sponsor_id uuid, p_user_id uuid, p_package text, p_preferred_position text DEFAULT NULL::text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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
  v_amount numeric;
BEGIN
  IF EXISTS (SELECT 1 FROM mlm_members WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'User already has an MLM membership';
  END IF;

  -- Resolve BV: known legacy codes first, then fall back to mlm_packages.pv by amount/name
  IF p_package IN ('9999','Gold') THEN
    SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='bv_9999'),10000) INTO v_bv;
  ELSIF p_package IN ('4999','4990','Silver') THEN
    SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='bv_4999'),5000) INTO v_bv;
  ELSIF p_package IN ('2490','Starter','Starter2490') THEN
    SELECT COALESCE(pv*100, 3000) INTO v_bv FROM mlm_packages WHERE amount=2490 LIMIT 1;
    IF v_bv IS NULL THEN v_bv := 3000; END IF;
  ELSE
    BEGIN
      v_amount := p_package::numeric;
      SELECT COALESCE(pv*100, 3000) INTO v_bv FROM mlm_packages WHERE amount=v_amount LIMIT 1;
    EXCEPTION WHEN OTHERS THEN v_bv := NULL;
    END;
    IF v_bv IS NULL THEN v_bv := 3000; END IF;
  END IF;

  -- Preferred position then BFS spillover
  IF p_preferred_position IN ('left','right') THEN
    IF NOT EXISTS (SELECT 1 FROM mlm_members WHERE placement_parent_id=p_sponsor_id AND position=p_preferred_position) THEN
      v_parent_id := p_sponsor_id; v_position := p_preferred_position;
    ELSE
      SELECT id INTO v_left_child FROM mlm_members WHERE placement_parent_id=p_sponsor_id AND position=p_preferred_position;
      v_queue := ARRAY[v_left_child];
      WHILE array_length(v_queue,1) > 0 LOOP
        v_current := v_queue[1]; v_queue := v_queue[2:];
        SELECT id INTO v_left_child FROM mlm_members WHERE placement_parent_id=v_current AND position='left';
        IF NOT FOUND THEN v_parent_id := v_current; v_position := 'left'; EXIT; END IF;
        SELECT id INTO v_right_child FROM mlm_members WHERE placement_parent_id=v_current AND position='right';
        IF NOT FOUND THEN v_parent_id := v_current; v_position := 'right'; EXIT; END IF;
        v_queue := v_queue || v_left_child || v_right_child;
      END LOOP;
    END IF;
  END IF;

  IF v_parent_id IS NULL THEN
    v_queue := ARRAY[p_sponsor_id];
    WHILE array_length(v_queue,1) > 0 LOOP
      v_current := v_queue[1]; v_queue := v_queue[2:];
      SELECT id INTO v_left_child FROM mlm_members WHERE placement_parent_id=v_current AND position='left';
      IF NOT FOUND THEN v_parent_id := v_current; v_position := 'left'; EXIT; END IF;
      SELECT id INTO v_right_child FROM mlm_members WHERE placement_parent_id=v_current AND position='right';
      IF NOT FOUND THEN v_parent_id := v_current; v_position := 'right'; EXIT; END IF;
      v_queue := v_queue || v_left_child || v_right_child;
    END LOOP;
  END IF;

  IF v_parent_id IS NULL THEN RAISE EXCEPTION 'Could not find placement position'; END IF;

  INSERT INTO mlm_members (user_id, sponsor_id, placement_parent_id, position, join_package, status, registration_status)
  VALUES (p_user_id, p_sponsor_id, v_parent_id, v_position, p_package, 'active', 'approved')
  RETURNING id INTO v_new_id;

  PERFORM add_bv_to_tree(v_new_id, v_bv);
  RETURN v_new_id;
END;
$$;

-- 3) Create admin root MLM member if none exists
DO $$
DECLARE
  v_admin uuid;
  v_exists uuid;
BEGIN
  SELECT user_id INTO v_admin FROM user_roles WHERE role='admin' ORDER BY user_id LIMIT 1;
  IF v_admin IS NULL THEN RETURN; END IF;

  SELECT id INTO v_exists FROM mlm_members WHERE user_id=v_admin;
  IF v_exists IS NOT NULL THEN RETURN;
  END IF;

  INSERT INTO mlm_members (user_id, sponsor_id, placement_parent_id, position, join_package, status, registration_status, rank)
  VALUES (v_admin, NULL, NULL, NULL, 'ADMIN', 'active', 'approved', 'Admin');
END $$;

-- 4) Helper RPC: returns admin root member id (used as fallback sponsor)
CREATE OR REPLACE FUNCTION public.get_admin_root_member()
RETURNS TABLE(id uuid, member_code text, user_id uuid)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT m.id, m.member_code, m.user_id
  FROM public.mlm_members m
  JOIN public.user_roles ur ON ur.user_id = m.user_id AND ur.role='admin'
  ORDER BY m.created_at ASC
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_admin_root_member() TO anon, authenticated;

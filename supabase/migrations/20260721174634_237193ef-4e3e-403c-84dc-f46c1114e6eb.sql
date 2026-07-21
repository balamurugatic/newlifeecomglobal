-- Phase 1: simplify registration placement to Pure PV and stop legacy member-count matching

CREATE OR REPLACE FUNCTION public.get_package_pv(p_package text)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pv numeric;
  v_amount numeric;
  v_uuid uuid;
BEGIN
  IF p_package IS NULL OR btrim(p_package) = '' THEN
    RETURN 0;
  END IF;

  -- Unified Package Master: package id
  BEGIN
    v_uuid := btrim(p_package)::uuid;
    SELECT total_pv INTO v_pv
    FROM public.packages
    WHERE id = v_uuid AND active = true
    LIMIT 1;
    IF COALESCE(v_pv, 0) > 0 THEN
      RETURN v_pv;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  -- Unified Package Master: exact package name
  SELECT total_pv INTO v_pv
  FROM public.packages
  WHERE lower(name) = lower(btrim(p_package)) AND active = true
  ORDER BY updated_at DESC
  LIMIT 1;
  IF COALESCE(v_pv, 0) > 0 THEN
    RETURN v_pv;
  END IF;

  -- Legacy aliases kept only for old records
  IF p_package IN ('Gold','9999') THEN RETURN 100; END IF;
  IF p_package IN ('Silver','4999','4990') THEN RETURN 50; END IF;
  IF p_package IN ('Starter','Starter2490','2490') THEN RETURN 30; END IF;

  -- Legacy package table fallback
  BEGIN
    v_amount := btrim(p_package)::numeric;
    SELECT pv INTO v_pv
    FROM public.mlm_packages
    WHERE amount = v_amount AND active = true
    LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    v_pv := NULL;
  END;

  IF COALESCE(v_pv, 0) <= 0 THEN
    SELECT pv INTO v_pv
    FROM public.mlm_packages
    WHERE lower(name) = lower(btrim(p_package)) AND active = true
    LIMIT 1;
  END IF;

  RETURN COALESCE(v_pv, 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_pair_pv_size()
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pair_pv numeric;
BEGIN
  SELECT NULLIF(setting_value, '')::numeric INTO v_pair_pv
  FROM public.mlm_settings
  WHERE setting_key IN ('pair_pv_size', 'pv_pair_size', 'matching_pair_pv')
  ORDER BY updated_at DESC
  LIMIT 1;

  RETURN COALESCE(NULLIF(v_pair_pv, 0), 30);
EXCEPTION WHEN OTHERS THEN
  RETURN 30;
END;
$$;

CREATE OR REPLACE FUNCTION public.auto_place_member(
  p_sponsor_id uuid,
  p_user_id uuid,
  p_package text,
  p_preferred_position text DEFAULT NULL::text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent_id uuid;
  v_position text;
  v_new_id uuid;
  v_queue uuid[];
  v_current uuid;
  v_left_child uuid;
  v_right_child uuid;
  v_package_pv numeric;
BEGIN
  IF EXISTS (SELECT 1 FROM public.mlm_members WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'User already has an MLM membership';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.mlm_members WHERE id = p_sponsor_id AND status = 'active') THEN
    RAISE EXCEPTION 'Sponsor not found or inactive';
  END IF;

  v_package_pv := public.get_package_pv(p_package);
  IF COALESCE(v_package_pv, 0) <= 0 THEN
    RAISE EXCEPTION 'Selected package has no active PV configuration';
  END IF;

  -- Preferred position first, then spillover below that selected side.
  IF p_preferred_position IN ('left','right') THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.mlm_members
      WHERE placement_parent_id = p_sponsor_id AND position = p_preferred_position
    ) THEN
      v_parent_id := p_sponsor_id;
      v_position := p_preferred_position;
    ELSE
      SELECT id INTO v_left_child
      FROM public.mlm_members
      WHERE placement_parent_id = p_sponsor_id AND position = p_preferred_position
      LIMIT 1;

      v_queue := ARRAY[v_left_child];
      WHILE array_length(v_queue, 1) > 0 LOOP
        v_current := v_queue[1];
        v_queue := v_queue[2:];

        SELECT id INTO v_left_child
        FROM public.mlm_members
        WHERE placement_parent_id = v_current AND position = 'left'
        LIMIT 1;
        IF NOT FOUND THEN
          v_parent_id := v_current;
          v_position := 'left';
          EXIT;
        END IF;

        SELECT id INTO v_right_child
        FROM public.mlm_members
        WHERE placement_parent_id = v_current AND position = 'right'
        LIMIT 1;
        IF NOT FOUND THEN
          v_parent_id := v_current;
          v_position := 'right';
          EXIT;
        END IF;

        v_queue := v_queue || v_left_child || v_right_child;
      END LOOP;
    END IF;
  END IF;

  -- Auto placement: first available spot under sponsor.
  IF v_parent_id IS NULL THEN
    v_queue := ARRAY[p_sponsor_id];
    WHILE array_length(v_queue, 1) > 0 LOOP
      v_current := v_queue[1];
      v_queue := v_queue[2:];

      SELECT id INTO v_left_child
      FROM public.mlm_members
      WHERE placement_parent_id = v_current AND position = 'left'
      LIMIT 1;
      IF NOT FOUND THEN
        v_parent_id := v_current;
        v_position := 'left';
        EXIT;
      END IF;

      SELECT id INTO v_right_child
      FROM public.mlm_members
      WHERE placement_parent_id = v_current AND position = 'right'
      LIMIT 1;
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

  INSERT INTO public.mlm_members (
    user_id, sponsor_id, placement_parent_id, position, join_package, status, registration_status
  )
  VALUES (
    p_user_id, p_sponsor_id, v_parent_id, v_position, p_package, 'active', 'approved'
  )
  RETURNING id INTO v_new_id;

  -- Pure PV crediting is handled by mlm_members_pv_activation trigger.
  -- Legacy BV/member-count crediting is intentionally not run here.
  RETURN v_new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.auto_place_member(
  p_sponsor_id uuid,
  p_user_id uuid,
  p_package text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.auto_place_member(p_sponsor_id, p_user_id, p_package, NULL);
END;
$$;

-- Stop older member-count based pair matching from running in parallel with Pure PV matching.
DROP TRIGGER IF EXISTS trg_mlm_pair_matching_v2_aiu ON public.mlm_members;
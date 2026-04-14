
-- Add carry forward and daily tracking columns to mlm_members
ALTER TABLE public.mlm_members
  ADD COLUMN IF NOT EXISTS carry_forward_left_bv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS carry_forward_right_bv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_income numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_income_date date,
  ADD COLUMN IF NOT EXISTS total_pairs integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS today_pairs integer NOT NULL DEFAULT 0;

-- Seed mlm_settings with binary-specific keys (skip if already exists)
INSERT INTO public.mlm_settings (setting_key, setting_value, description)
VALUES
  ('bv_4999', '5000', 'BV assigned for ₹4999 Starter package'),
  ('bv_9999', '10000', 'BV assigned for ₹9999 Gold package'),
  ('match_income', '300', 'Income per binary pair match (₹)'),
  ('daily_cap', '5000', 'Maximum daily binary income per user (₹)')
ON CONFLICT DO NOTHING;

-- Create unique constraint on mlm_settings.setting_key if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'mlm_settings_setting_key_key') THEN
    ALTER TABLE public.mlm_settings ADD CONSTRAINT mlm_settings_setting_key_key UNIQUE (setting_key);
  END IF;
END $$;

-- Function: process binary matching for a given member
CREATE OR REPLACE FUNCTION public.process_binary_matching(p_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member mlm_members%ROWTYPE;
  v_left_bv numeric;
  v_right_bv numeric;
  v_match_income numeric;
  v_daily_cap numeric;
  v_pairs integer;
  v_income numeric;
  v_today date := CURRENT_DATE;
  v_current_daily numeric;
BEGIN
  SELECT * INTO v_member FROM mlm_members WHERE id = p_member_id AND status = 'active';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Member not found or inactive');
  END IF;

  -- Get settings
  SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'match_income'), 300) INTO v_match_income;
  SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'daily_cap'), 5000) INTO v_daily_cap;

  -- Reset daily counters if new day
  IF v_member.last_income_date IS NULL OR v_member.last_income_date < v_today THEN
    v_current_daily := 0;
  ELSE
    v_current_daily := v_member.daily_income;
  END IF;

  -- Calculate available BV (current + carry forward)
  v_left_bv := v_member.total_left_bv + v_member.carry_forward_left_bv;
  v_right_bv := v_member.total_right_bv + v_member.carry_forward_right_bv;

  -- Find minimum BV unit for matching (use smaller of bv_4999 settings)
  -- Match pairs: min(left, right) / match_unit
  -- For simplicity, 1 pair = 5000 BV matched from each side
  v_pairs := LEAST(
    FLOOR(v_left_bv / 5000),
    FLOOR(v_right_bv / 5000)
  );

  IF v_pairs <= 0 THEN
    RETURN jsonb_build_object('pairs', 0, 'income', 0, 'message', 'No pairs to match');
  END IF;

  -- Apply daily cap
  v_income := v_pairs * v_match_income;
  IF v_current_daily + v_income > v_daily_cap THEN
    v_income := GREATEST(v_daily_cap - v_current_daily, 0);
    v_pairs := FLOOR(v_income / v_match_income);
    v_income := v_pairs * v_match_income;
  END IF;

  IF v_pairs <= 0 THEN
    RETURN jsonb_build_object('pairs', 0, 'income', 0, 'message', 'Daily cap reached');
  END IF;

  -- Deduct matched BV, carry forward remainder
  UPDATE mlm_members SET
    total_left_bv = 0,
    total_right_bv = 0,
    carry_forward_left_bv = v_left_bv - (v_pairs * 5000),
    carry_forward_right_bv = v_right_bv - (v_pairs * 5000),
    daily_income = v_current_daily + v_income,
    last_income_date = v_today,
    today_pairs = CASE WHEN last_income_date = v_today THEN today_pairs + v_pairs ELSE v_pairs END,
    total_pairs = total_pairs + v_pairs,
    updated_at = now()
  WHERE id = p_member_id;

  -- Credit income
  INSERT INTO mlm_income (user_id, type, amount, description, status)
  VALUES (v_member.user_id, 'binary_matching', v_income,
    v_pairs || ' pair(s) matched @ ₹' || v_match_income || ' each', 'credited');

  -- Update wallet
  UPDATE wallets SET
    balance = balance + v_income,
    total_earned = total_earned + v_income,
    updated_at = now()
  WHERE user_id = v_member.user_id;

  RETURN jsonb_build_object('pairs', v_pairs, 'income', v_income, 'carry_left', v_left_bv - (v_pairs * 5000), 'carry_right', v_right_bv - (v_pairs * 5000));
END;
$$;

-- Function: add BV to upline tree when a purchase happens
CREATE OR REPLACE FUNCTION public.add_bv_to_tree(p_member_id uuid, p_bv numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current mlm_members%ROWTYPE;
  v_parent mlm_members%ROWTYPE;
BEGIN
  SELECT * INTO v_current FROM mlm_members WHERE id = p_member_id;
  IF NOT FOUND THEN RETURN; END IF;

  -- Walk up the tree and add BV to parent's left or right
  WHILE v_current.placement_parent_id IS NOT NULL LOOP
    SELECT * INTO v_parent FROM mlm_members WHERE id = v_current.placement_parent_id;
    IF NOT FOUND THEN EXIT; END IF;

    IF v_current.position = 'left' THEN
      UPDATE mlm_members SET total_left_bv = total_left_bv + p_bv, updated_at = now() WHERE id = v_parent.id;
    ELSIF v_current.position = 'right' THEN
      UPDATE mlm_members SET total_right_bv = total_right_bv + p_bv, updated_at = now() WHERE id = v_parent.id;
    END IF;

    v_current := v_parent;
  END LOOP;
END;
$$;

-- Function: auto-place a new member in binary tree with spillover
CREATE OR REPLACE FUNCTION public.auto_place_member(p_sponsor_id uuid, p_user_id uuid, p_package text)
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
  -- Determine BV from package
  IF p_package = '9999' OR p_package = 'Gold' THEN
    SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'bv_9999'), 10000) INTO v_bv;
  ELSE
    SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'bv_4999'), 5000) INTO v_bv;
  END IF;

  -- BFS to find first open position under sponsor
  v_queue := ARRAY[p_sponsor_id];
  v_parent_id := NULL;
  v_position := NULL;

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

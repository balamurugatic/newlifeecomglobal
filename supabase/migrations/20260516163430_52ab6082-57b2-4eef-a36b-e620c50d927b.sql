-- 1. Add weekly tracking columns
ALTER TABLE public.mlm_members
  ADD COLUMN IF NOT EXISTS weekly_income numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_income_week text;

-- 2. Seed weekly cap + per-rank caps (admins can edit later in MLM Settings)
INSERT INTO public.mlm_settings (setting_key, setting_value, description) VALUES
  ('weekly_cap',          '25000', 'Weekly Binary Income Cap (₹) — global default'),
  ('daily_cap_Starter',   '5000',  'Daily cap for Starter rank (₹)'),
  ('weekly_cap_Starter',  '25000', 'Weekly cap for Starter rank (₹)'),
  ('daily_cap_Silver',    '8000',  'Daily cap for Silver rank (₹)'),
  ('weekly_cap_Silver',   '40000', 'Weekly cap for Silver rank (₹)'),
  ('daily_cap_Gold',      '12000', 'Daily cap for Gold rank (₹)'),
  ('weekly_cap_Gold',     '60000', 'Weekly cap for Gold rank (₹)'),
  ('daily_cap_Diamond',   '20000', 'Daily cap for Diamond rank (₹)'),
  ('weekly_cap_Diamond',  '100000','Weekly cap for Diamond rank (₹)')
ON CONFLICT DO NOTHING;

-- 3. Replace binary matching with rank-aware daily + weekly caps
CREATE OR REPLACE FUNCTION public.process_binary_matching(p_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_member mlm_members%ROWTYPE;
  v_left_bv numeric;
  v_right_bv numeric;
  v_match_income numeric;
  v_daily_cap numeric;
  v_weekly_cap numeric;
  v_pairs integer;
  v_income numeric;
  v_today date := CURRENT_DATE;
  v_week text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');
  v_current_daily numeric;
  v_current_weekly numeric;
  v_room numeric;
BEGIN
  SELECT * INTO v_member FROM mlm_members WHERE id = p_member_id AND status = 'active';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Member not found or inactive');
  END IF;

  SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'match_income'), 300) INTO v_match_income;

  -- Per-rank daily cap, fallback to global daily_cap
  SELECT COALESCE(
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'daily_cap_' || COALESCE(v_member.rank,'Starter')),
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'daily_cap'),
    5000
  ) INTO v_daily_cap;

  -- Per-rank weekly cap, fallback to global weekly_cap
  SELECT COALESCE(
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'weekly_cap_' || COALESCE(v_member.rank,'Starter')),
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'weekly_cap'),
    v_daily_cap * 5
  ) INTO v_weekly_cap;

  -- Reset daily / weekly counters when boundary crossed
  v_current_daily  := CASE WHEN v_member.last_income_date = v_today THEN COALESCE(v_member.daily_income,0)  ELSE 0 END;
  v_current_weekly := CASE WHEN v_member.last_income_week = v_week  THEN COALESCE(v_member.weekly_income,0) ELSE 0 END;

  v_left_bv  := v_member.total_left_bv  + v_member.carry_forward_left_bv;
  v_right_bv := v_member.total_right_bv + v_member.carry_forward_right_bv;

  v_pairs := LEAST(FLOOR(v_left_bv / 5000), FLOOR(v_right_bv / 5000));
  IF v_pairs <= 0 THEN
    RETURN jsonb_build_object('pairs', 0, 'income', 0, 'message', 'No pairs to match');
  END IF;

  v_income := v_pairs * v_match_income;

  -- Apply daily cap
  v_room := GREATEST(v_daily_cap - v_current_daily, 0);
  IF v_income > v_room THEN v_income := v_room; END IF;

  -- Apply weekly cap
  v_room := GREATEST(v_weekly_cap - v_current_weekly, 0);
  IF v_income > v_room THEN v_income := v_room; END IF;

  v_pairs := FLOOR(v_income / v_match_income);
  v_income := v_pairs * v_match_income;

  IF v_pairs <= 0 THEN
    RETURN jsonb_build_object('pairs', 0, 'income', 0, 'message', 'Daily or weekly cap reached');
  END IF;

  UPDATE mlm_members SET
    total_left_bv = 0,
    total_right_bv = 0,
    carry_forward_left_bv  = v_left_bv  - (v_pairs * 5000),
    carry_forward_right_bv = v_right_bv - (v_pairs * 5000),
    daily_income   = v_current_daily  + v_income,
    weekly_income  = v_current_weekly + v_income,
    last_income_date = v_today,
    last_income_week = v_week,
    today_pairs = CASE WHEN last_income_date = v_today THEN today_pairs + v_pairs ELSE v_pairs END,
    total_pairs = total_pairs + v_pairs,
    updated_at = now()
  WHERE id = p_member_id;

  INSERT INTO mlm_income (user_id, type, amount, description, status)
  VALUES (v_member.user_id, 'binary_matching', v_income,
    v_pairs || ' pair(s) matched @ ₹' || v_match_income || ' each', 'credited');

  UPDATE wallets SET
    balance = balance + v_income,
    total_earned = total_earned + v_income,
    updated_at = now()
  WHERE user_id = v_member.user_id;

  RETURN jsonb_build_object(
    'pairs', v_pairs, 'income', v_income,
    'daily_used', v_current_daily + v_income, 'daily_cap', v_daily_cap,
    'weekly_used', v_current_weekly + v_income, 'weekly_cap', v_weekly_cap,
    'carry_left',  v_left_bv  - (v_pairs * 5000),
    'carry_right', v_right_bv - (v_pairs * 5000)
  );
END;
$function$;
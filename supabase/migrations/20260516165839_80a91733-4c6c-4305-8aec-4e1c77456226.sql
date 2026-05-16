
INSERT INTO public.mlm_settings (setting_key, setting_value, description)
VALUES ('binary_repurchase_deduct_percent', '10', 'Percent of binary matching income auto-deducted and credited to repurchase wallet')
ON CONFLICT (setting_key) DO NOTHING;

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
  v_rep_pct numeric;
  v_rep_amount numeric := 0;
  v_main_amount numeric;
BEGIN
  SELECT * INTO v_member FROM mlm_members WHERE id = p_member_id AND status = 'active';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Member not found or inactive');
  END IF;

  SELECT COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'match_income'), 300) INTO v_match_income;

  SELECT COALESCE(
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'daily_cap_' || COALESCE(v_member.rank,'Starter')),
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'daily_cap'),
    5000
  ) INTO v_daily_cap;

  SELECT COALESCE(
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'weekly_cap_' || COALESCE(v_member.rank,'Starter')),
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'weekly_cap'),
    v_daily_cap * 5
  ) INTO v_weekly_cap;

  SELECT COALESCE(
    (SELECT setting_value::numeric FROM mlm_settings WHERE setting_key = 'binary_repurchase_deduct_percent'),
    0
  ) INTO v_rep_pct;

  v_current_daily  := CASE WHEN v_member.last_income_date = v_today THEN COALESCE(v_member.daily_income,0)  ELSE 0 END;
  v_current_weekly := CASE WHEN v_member.last_income_week = v_week  THEN COALESCE(v_member.weekly_income,0) ELSE 0 END;

  v_left_bv  := v_member.total_left_bv  + v_member.carry_forward_left_bv;
  v_right_bv := v_member.total_right_bv + v_member.carry_forward_right_bv;

  v_pairs := LEAST(FLOOR(v_left_bv / 5000), FLOOR(v_right_bv / 5000));
  IF v_pairs <= 0 THEN
    RETURN jsonb_build_object('pairs', 0, 'income', 0, 'message', 'No pairs to match');
  END IF;

  v_income := v_pairs * v_match_income;

  v_room := GREATEST(v_daily_cap - v_current_daily, 0);
  IF v_income > v_room THEN v_income := v_room; END IF;

  v_room := GREATEST(v_weekly_cap - v_current_weekly, 0);
  IF v_income > v_room THEN v_income := v_room; END IF;

  v_pairs := FLOOR(v_income / v_match_income);
  v_income := v_pairs * v_match_income;

  IF v_pairs <= 0 THEN
    RETURN jsonb_build_object('pairs', 0, 'income', 0, 'message', 'Daily or weekly cap reached');
  END IF;

  -- Split: repurchase deduction vs main wallet credit
  v_rep_amount := ROUND(v_income * v_rep_pct / 100.0, 2);
  IF v_rep_amount < 0 THEN v_rep_amount := 0; END IF;
  IF v_rep_amount > v_income THEN v_rep_amount := v_income; END IF;
  v_main_amount := v_income - v_rep_amount;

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
    v_pairs || ' pair(s) matched @ ₹' || v_match_income ||
    CASE WHEN v_rep_amount > 0 THEN ' (₹' || v_rep_amount || ' to repurchase)' ELSE '' END,
    'credited');

  UPDATE wallets SET
    balance = balance + v_main_amount,
    total_earned = total_earned + v_main_amount,
    updated_at = now()
  WHERE user_id = v_member.user_id;

  IF v_rep_amount > 0 THEN
    PERFORM ensure_repurchase_wallet(v_member.user_id);
    UPDATE repurchase_wallets SET
      balance = balance + v_rep_amount,
      total_credited = total_credited + v_rep_amount,
      updated_at = now()
    WHERE user_id = v_member.user_id;
    INSERT INTO repurchase_wallet_transactions(user_id, direction, amount, source, description)
      VALUES (v_member.user_id, 'credit', v_rep_amount, 'binary_deduction',
        v_rep_pct || '% deduction from binary income (₹' || v_income || ')');
  END IF;

  RETURN jsonb_build_object(
    'pairs', v_pairs, 'income', v_income,
    'main_credit', v_main_amount, 'repurchase_credit', v_rep_amount,
    'deduct_percent', v_rep_pct,
    'daily_used', v_current_daily + v_income, 'daily_cap', v_daily_cap,
    'weekly_used', v_current_weekly + v_income, 'weekly_cap', v_weekly_cap,
    'carry_left',  v_left_bv  - (v_pairs * 5000),
    'carry_right', v_right_bv - (v_pairs * 5000)
  );
END;
$function$;

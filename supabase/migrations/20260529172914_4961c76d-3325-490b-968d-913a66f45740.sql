
-- ============================================
-- AUTO POSITION UPGRADE
-- ============================================
CREATE OR REPLACE FUNCTION public.auto_upgrade_position(p_user_id uuid, p_pair_count integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member mlm_members%ROWTYPE;
  v_target mlm_positions%ROWTYPE;
  v_current_name text;
BEGIN
  SELECT * INTO v_member FROM mlm_members WHERE user_id = p_user_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('skipped','no_member'); END IF;
  v_current_name := COALESCE(v_member.rank, 'Starter');

  -- find highest active position whose pair_count is <= achieved pairs
  SELECT * INTO v_target FROM mlm_positions
    WHERE active = true AND pair_count <= p_pair_count
    ORDER BY pair_count DESC LIMIT 1;
  IF NOT FOUND OR v_target.name = v_current_name THEN
    RETURN jsonb_build_object('skipped','no_upgrade');
  END IF;

  UPDATE mlm_members SET rank = v_target.name, rank_updated_at = now() WHERE user_id = p_user_id;
  INSERT INTO mlm_position_history(user_id, from_position, to_position, pair_count, reward_paid)
    VALUES (p_user_id, v_current_name, v_target.name, p_pair_count, v_target.reward);

  IF v_target.reward > 0 THEN
    INSERT INTO wallets(user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
    UPDATE wallets SET balance = balance + v_target.reward, total_earned = total_earned + v_target.reward, updated_at = now() WHERE user_id = p_user_id;
    INSERT INTO mlm_income(user_id, type, amount, description, status)
      VALUES (p_user_id, 'rank_reward', v_target.reward, 'Promoted to ' || v_target.name, 'credited');
  END IF;
  RETURN jsonb_build_object('upgraded', true, 'to', v_target.name, 'reward', v_target.reward);
END; $$;

-- ============================================
-- DYNAMIC BINARY MATCHING (reads slabs + settings)
-- ============================================
CREATE OR REPLACE FUNCTION public.process_binary_matching(p_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member mlm_members%ROWTYPE;
  v_settings mlm_commission_settings%ROWTYPE;
  v_slab mlm_pair_matching_slabs%ROWTYPE;
  v_left_bv numeric; v_right_bv numeric;
  v_pair_pv numeric; v_pairs integer; v_total_pairs integer;
  v_gross numeric; v_admin_chg numeric; v_tds numeric; v_net numeric;
  v_cap numeric; v_used numeric; v_room numeric;
  v_today date := CURRENT_DATE;
  v_week text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW');
  v_month text := to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM');
BEGIN
  SELECT * INTO v_member FROM mlm_members WHERE id = p_member_id AND status = 'active';
  IF NOT FOUND THEN RETURN jsonb_build_object('error','member_inactive'); END IF;

  SELECT * INTO v_settings FROM mlm_commission_settings ORDER BY updated_at DESC LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','no_commission_settings'); END IF;

  v_left_bv := v_member.total_left_bv + v_member.carry_forward_left_bv;
  v_right_bv := v_member.total_right_bv + v_member.carry_forward_right_bv;

  -- pair PV = minimum side (one pair = matching one full PV unit on both sides)
  v_pair_pv := LEAST(v_left_bv, v_right_bv);
  IF v_pair_pv <= 0 THEN RETURN jsonb_build_object('pairs',0,'income',0,'message','no_pairs'); END IF;

  -- find largest active slab whose matching_pv <= pair_pv
  SELECT * INTO v_slab FROM mlm_pair_matching_slabs
    WHERE active = true AND matching_pv <= v_pair_pv
    ORDER BY matching_pv DESC LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('pairs',0,'income',0,'message','no_matching_slab'); END IF;

  -- compute how many full slab-units fit
  v_pairs := FLOOR(v_pair_pv / v_slab.matching_pv);
  IF v_pairs <= 0 THEN RETURN jsonb_build_object('pairs',0,'income',0); END IF;
  v_gross := v_pairs * v_slab.pair_income;

  -- apply capping (based on configured type)
  IF v_settings.binary_capping_type = 'daily' THEN
    v_cap := v_settings.daily_cap_amount;
    v_used := CASE WHEN v_member.last_income_date = v_today THEN COALESCE(v_member.daily_income,0) ELSE 0 END;
  ELSIF v_settings.binary_capping_type = 'weekly' THEN
    v_cap := v_settings.weekly_cap_amount;
    v_used := CASE WHEN v_member.last_income_week = v_week THEN COALESCE(v_member.weekly_income,0) ELSE 0 END;
  ELSE
    v_cap := v_settings.monthly_cap_amount;
    v_used := 0; -- monthly tracking simplified
  END IF;
  v_room := GREATEST(v_cap - v_used, 0);
  IF v_gross > v_room THEN v_gross := v_room; END IF;

  -- snap back to whole pair units
  v_pairs := FLOOR(v_gross / v_slab.pair_income);
  v_gross := v_pairs * v_slab.pair_income;
  IF v_pairs <= 0 THEN RETURN jsonb_build_object('pairs',0,'income',0,'message','cap_reached'); END IF;

  -- charges
  v_admin_chg := ROUND(v_gross * v_settings.admin_charge_percent / 100.0, 2);
  v_tds := ROUND(v_gross * v_settings.tds_percent / 100.0, 2);
  v_net := v_gross - v_admin_chg - v_tds;

  -- consume BV
  UPDATE mlm_members SET
    total_left_bv = 0, total_right_bv = 0,
    carry_forward_left_bv  = v_left_bv  - (v_pairs * v_slab.matching_pv),
    carry_forward_right_bv = v_right_bv - (v_pairs * v_slab.matching_pv),
    daily_income  = (CASE WHEN last_income_date = v_today THEN COALESCE(daily_income,0) ELSE 0 END) + v_gross,
    weekly_income = (CASE WHEN last_income_week = v_week THEN COALESCE(weekly_income,0) ELSE 0 END) + v_gross,
    last_income_date = v_today,
    last_income_week = v_week,
    today_pairs = (CASE WHEN last_income_date = v_today THEN today_pairs ELSE 0 END) + v_pairs,
    total_pairs = total_pairs + v_pairs,
    updated_at = now()
  WHERE id = p_member_id;

  v_total_pairs := v_member.total_pairs + v_pairs;

  -- log + credit
  INSERT INTO mlm_matching_income_logs(user_id, pairs_matched, matching_pv, slab_id, gross_amount, admin_charge, tds_amount, net_amount, description)
    VALUES (v_member.user_id, v_pairs, v_slab.matching_pv, v_slab.id, v_gross, v_admin_chg, v_tds, v_net,
            v_pairs || ' pair(s) @ ' || v_slab.matching_pv || ' PV slab');

  INSERT INTO mlm_income(user_id, type, amount, description, status)
    VALUES (v_member.user_id, 'binary_matching', v_net,
            v_pairs || ' pair(s) @ ₹' || v_slab.pair_income || ' (gross ₹' || v_gross || ', admin ₹' || v_admin_chg || ', TDS ₹' || v_tds || ')',
            'credited');

  INSERT INTO wallets(user_id) VALUES (v_member.user_id) ON CONFLICT (user_id) DO NOTHING;
  UPDATE wallets SET balance = balance + v_net, total_earned = total_earned + v_net, updated_at = now()
    WHERE user_id = v_member.user_id;

  -- auto rank upgrade
  PERFORM auto_upgrade_position(v_member.user_id, v_total_pairs);

  RETURN jsonb_build_object(
    'pairs', v_pairs, 'slab_pv', v_slab.matching_pv,
    'gross', v_gross, 'admin_charge', v_admin_chg, 'tds', v_tds, 'net', v_net,
    'cap_type', v_settings.binary_capping_type, 'cap', v_cap, 'used', v_used + v_gross
  );
END; $$;

-- 1. Extend log table
ALTER TABLE public.mlm_matching_income_logs
  ADD COLUMN IF NOT EXISTS week_tag text,
  ADD COLUMN IF NOT EXISTS repurchase_amount numeric NOT NULL DEFAULT 0;

-- 2. Neutralise legacy deduction so v2 alone controls the split
UPDATE public.mlm_settings SET setting_value = '0'
 WHERE setting_key = 'binary_repurchase_deduct_percent';

-- 3. Rewrite v2 with clear deductions + repurchase wallet credit + week tagging
CREATE OR REPLACE FUNCTION public.process_pair_matching_v2(
  p_member_id uuid,
  p_trigger_pv numeric DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_member mlm_members%ROWTYPE;
  v_left_count int := 0;
  v_right_count int := 0;
  v_target_pairs int;
  v_delta int;
  v_slab mlm_pair_matching_slabs%ROWTYPE;
  v_pv numeric;
  v_per_pair numeric;
  v_gross numeric;
  v_admin_pct numeric := 5;
  v_tds_pct numeric := 2;
  v_rep_pct numeric := 3;
  v_admin_cut numeric;
  v_tds_cut numeric;
  v_rep_cut numeric;
  v_net numeric;
  v_today date := CURRENT_DATE;
  v_week text := to_char(v_today, 'IYYY-"W"IW');
BEGIN
  SELECT * INTO v_member FROM mlm_members WHERE id = p_member_id;
  IF NOT FOUND OR v_member.status <> 'active' THEN
    RETURN jsonb_build_object('skipped','inactive');
  END IF;

  WITH RECURSIVE leg(id, root_pos) AS (
    SELECT c.id, c.position FROM mlm_members c
     WHERE c.placement_parent_id = p_member_id AND c.position IN ('left','right')
    UNION ALL
    SELECT m.id, leg.root_pos FROM mlm_members m JOIN leg ON m.placement_parent_id = leg.id
  )
  SELECT COUNT(*) FILTER (WHERE leg.root_pos='left' AND mm.status='active'),
         COUNT(*) FILTER (WHERE leg.root_pos='right' AND mm.status='active')
  INTO v_left_count, v_right_count
  FROM leg JOIN mlm_members mm ON mm.id = leg.id;

  v_target_pairs := LEAST(v_left_count, v_right_count);
  v_delta := v_target_pairs - COALESCE(v_member.total_matched_pairs, 0);

  UPDATE mlm_members SET
    left_active_count = v_left_count,
    right_active_count = v_right_count,
    cf_left_count  = GREATEST(v_left_count  - v_target_pairs, 0),
    cf_right_count = GREATEST(v_right_count - v_target_pairs, 0),
    updated_at = now()
  WHERE id = p_member_id;

  IF v_delta <= 0 THEN
    RETURN jsonb_build_object('left',v_left_count,'right',v_right_count,'pairs',0,'message','no_new_pair');
  END IF;

  v_pv := COALESCE(p_trigger_pv, get_package_pv(v_member.join_package));
  IF v_pv IS NULL OR v_pv <= 0 THEN v_pv := 30; END IF;

  SELECT * INTO v_slab FROM mlm_pair_matching_slabs
   WHERE active = true AND matching_pv <= v_pv
   ORDER BY matching_pv DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT * INTO v_slab FROM mlm_pair_matching_slabs WHERE active = true ORDER BY matching_pv ASC LIMIT 1;
  END IF;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('skipped','no_slab');
  END IF;

  v_per_pair := v_slab.pair_income;
  v_gross := v_delta * v_per_pair;

  -- Deduction percentages from live commission settings
  SELECT COALESCE(admin_charge_percent,5), COALESCE(tds_percent,2), COALESCE(repurchase_deduct_percent,3)
    INTO v_admin_pct, v_tds_pct, v_rep_pct
    FROM mlm_commission_settings ORDER BY updated_at DESC LIMIT 1;

  v_admin_cut := ROUND(v_gross * v_admin_pct / 100.0, 2);
  v_tds_cut   := ROUND(v_gross * v_tds_pct   / 100.0, 2);
  v_rep_cut   := ROUND(v_gross * v_rep_pct   / 100.0, 2);
  v_net       := GREATEST(v_gross - v_admin_cut - v_tds_cut - v_rep_cut, 0);

  UPDATE mlm_members SET
    total_matched_pairs = COALESCE(total_matched_pairs,0) + v_delta,
    today_matched_pairs = CASE WHEN last_pair_date = v_today THEN COALESCE(today_matched_pairs,0) ELSE 0 END + v_delta,
    today_pair_commission = CASE WHEN last_pair_date = v_today THEN COALESCE(today_pair_commission,0) ELSE 0 END + v_net,
    total_pair_commission = COALESCE(total_pair_commission,0) + v_net,
    pending_commission = COALESCE(pending_commission,0) + v_net,
    last_pair_date = v_today,
    total_pairs = COALESCE(total_pairs,0) + v_delta,
    today_pairs = CASE WHEN last_income_date = v_today THEN COALESCE(today_pairs,0) ELSE 0 END + v_delta,
    last_income_date = v_today,
    updated_at = now()
  WHERE id = p_member_id;

  INSERT INTO mlm_matching_income_logs(
    user_id, pairs_matched, matching_pv, slab_id,
    gross_amount, admin_charge, tds_amount, repurchase_amount, net_amount,
    week_tag, description
  ) VALUES (
    v_member.user_id, v_delta, v_pv, v_slab.id,
    v_gross, v_admin_cut, v_tds_cut, v_rep_cut, v_net,
    v_week,
    v_delta || ' pair(s) x ' || v_pv || ' PV = Rs.' || v_gross
      || ' | Admin ' || v_admin_pct || '% Rs.' || v_admin_cut
      || ' | TDS ' || v_tds_pct || '% Rs.' || v_tds_cut
      || ' | Repurchase ' || v_rep_pct || '% Rs.' || v_rep_cut
      || ' | Net Rs.' || v_net
  );

  INSERT INTO mlm_income(user_id, type, amount, description, status)
  VALUES (v_member.user_id, 'binary_matching', v_net,
          v_delta || ' pair(s) @ Rs.' || v_per_pair
            || ' (Gross Rs.' || v_gross || ', Deductions Rs.' || (v_admin_cut+v_tds_cut+v_rep_cut) || ')',
          'credited');

  -- Main wallet: net only
  INSERT INTO wallets(user_id) VALUES (v_member.user_id) ON CONFLICT (user_id) DO NOTHING;
  UPDATE wallets SET
    balance = balance + v_net,
    total_earned = total_earned + v_net,
    updated_at = now()
  WHERE user_id = v_member.user_id;

  -- Repurchase wallet: repurchase deduction
  IF v_rep_cut > 0 THEN
    PERFORM ensure_repurchase_wallet(v_member.user_id);
    UPDATE repurchase_wallets SET
      balance = balance + v_rep_cut,
      total_credited = total_credited + v_rep_cut,
      updated_at = now()
    WHERE user_id = v_member.user_id;
    INSERT INTO repurchase_wallet_transactions(user_id, direction, amount, source, description)
    VALUES (v_member.user_id, 'credit', v_rep_cut, 'pair_matching_repurchase',
      v_rep_pct || '% repurchase deduction from pair matching (Week ' || v_week || ', Gross Rs.' || v_gross || ')');
  END IF;

  RETURN jsonb_build_object(
    'pairs', v_delta,
    'week', v_week,
    'pv', v_pv,
    'gross', v_gross,
    'admin_cut', v_admin_cut,
    'tds_cut', v_tds_cut,
    'repurchase_cut', v_rep_cut,
    'net', v_net
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.process_pair_matching_v2(uuid, numeric) TO authenticated, service_role;
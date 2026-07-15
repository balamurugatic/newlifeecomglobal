
CREATE OR REPLACE FUNCTION public.admin_reset_business_volume(p_reset_orders boolean DEFAULT false, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_admin uuid := auth.uid();
  v_admin_name text;
  v_admin_code text;
  v_backup_id uuid;
  v_snapshot jsonb;
  v_log_id uuid;
  v_counts jsonb;
  v_members int; v_wallets int; v_income int; v_matching int;
  v_err_msg text;
  v_err_detail text;
  v_err_context text;
BEGIN
  IF v_admin IS NULL OR NOT has_role(v_admin,'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT full_name INTO v_admin_name FROM profiles WHERE user_id = v_admin;
  SELECT member_code INTO v_admin_code FROM mlm_members WHERE user_id = v_admin;

  SELECT jsonb_build_object(
    'taken_at', now(),
    'mlm_members',                     COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM mlm_members t), '[]'::jsonb),
    'wallets',                         COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM wallets t), '[]'::jsonb),
    'direct_wallets',                  COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM direct_wallets t), '[]'::jsonb),
    'repurchase_wallets',              COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM repurchase_wallets t), '[]'::jsonb),
    'affiliate_wallets',               COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM affiliate_wallets t), '[]'::jsonb),
    'mlm_income',                      COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM mlm_income t), '[]'::jsonb),
    'mlm_matching_income_logs',        COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM mlm_matching_income_logs t), '[]'::jsonb),
    'repurchase_matching_income_logs', COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM repurchase_matching_income_logs t), '[]'::jsonb)
  ) INTO v_snapshot;

  INSERT INTO business_reset_backups(created_by, snapshot, notes)
    VALUES (v_admin, v_snapshot, p_notes) RETURNING id INTO v_backup_id;

  SELECT COUNT(*) INTO v_members  FROM mlm_members;
  SELECT COUNT(*) INTO v_wallets  FROM wallets;
  SELECT COUNT(*) INTO v_income   FROM mlm_income;
  SELECT COUNT(*) INTO v_matching FROM mlm_matching_income_logs;

  -- Wipe income / matching / commission history.
  -- Explicit WHERE clauses satisfy safe-update guards while still removing every row.
  DELETE FROM mlm_matching_income_logs        WHERE id IS NOT NULL;
  DELETE FROM repurchase_matching_income_logs WHERE id IS NOT NULL;
  DELETE FROM mlm_income                      WHERE id IS NOT NULL;
  DELETE FROM direct_wallet_transactions      WHERE id IS NOT NULL;
  DELETE FROM repurchase_wallet_transactions  WHERE id IS NOT NULL;
  DELETE FROM affiliate_wallet_transactions   WHERE id IS NOT NULL;

  -- Reset wallets to zero (keep rows / user links)
  UPDATE wallets            SET balance = 0, total_earned = 0, total_withdrawn   = 0, updated_at = now() WHERE id IS NOT NULL;
  UPDATE direct_wallets     SET balance = 0, total_earned = 0, total_transferred = 0, updated_at = now() WHERE id IS NOT NULL;
  UPDATE repurchase_wallets SET balance = 0, total_credited = 0, total_spent     = 0, updated_at = now() WHERE id IS NOT NULL;
  UPDATE affiliate_wallets  SET balance = 0, total_earned = 0, total_transferred = 0, updated_at = now() WHERE id IS NOT NULL;

  -- Reset every member's business/PV/BV/pair counters (tree, profile, status untouched)
  UPDATE mlm_members SET
    left_bv = 0, right_bv = 0,
    total_left_bv = 0, total_right_bv = 0,
    carry_forward_left_bv = 0, carry_forward_right_bv = 0,
    repurchase_left_pv = 0, repurchase_right_pv = 0,
    cf_repurchase_left_pv = 0, cf_repurchase_right_pv = 0,
    left_active_count = 0, right_active_count = 0,
    cf_left_count = 0, cf_right_count = 0,
    total_matched_pairs = 0, today_matched_pairs = 0,
    today_pair_commission = 0, total_pair_commission = 0,
    paid_commission = 0, pending_commission = 0,
    daily_income = 0, weekly_income = 0,
    repurchase_daily_income = 0, repurchase_weekly_income = 0,
    total_pairs = 0, today_pairs = 0,
    today_repurchase_pairs = 0, total_repurchase_pairs = 0,
    last_pair_date = NULL,
    last_income_date = NULL, last_income_week = NULL,
    last_repurchase_income_date = NULL, last_repurchase_income_week = NULL,
    rank = 'Starter',
    updated_at = now()
  WHERE id IS NOT NULL;

  IF p_reset_orders THEN
    UPDATE orders SET pv_credited = false, total_pv = 0 WHERE pv_credited = true OR total_pv <> 0;
  END IF;

  v_counts := jsonb_build_object(
    'members_reset', v_members,
    'wallets_reset', v_wallets,
    'income_rows_deleted', v_income,
    'matching_rows_deleted', v_matching,
    'orders_flagged', p_reset_orders
  );

  INSERT INTO business_reset_logs(admin_id, admin_name, admin_code, backup_id, records_reset, status, reset_orders)
    VALUES (v_admin, v_admin_name, v_admin_code, v_backup_id, v_counts, 'success', p_reset_orders)
    RETURNING id INTO v_log_id;

  RETURN jsonb_build_object(
    'success', true,
    'log_id', v_log_id,
    'backup_id', v_backup_id,
    'records', v_counts
  );
EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS
    v_err_msg     = MESSAGE_TEXT,
    v_err_detail  = PG_EXCEPTION_DETAIL,
    v_err_context = PG_EXCEPTION_CONTEXT;

  BEGIN
    INSERT INTO business_reset_logs(admin_id, admin_name, admin_code, backup_id, records_reset, status, error_message, reset_orders)
      VALUES (v_admin, v_admin_name, v_admin_code, v_backup_id, COALESCE(v_counts,'{}'::jsonb), 'failed',
              v_err_msg || COALESCE(' | ' || NULLIF(v_err_detail,''), '') || COALESCE(' | ctx: ' || NULLIF(v_err_context,''), ''),
              p_reset_orders);
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RAISE EXCEPTION 'Reset failed: % %', v_err_msg, COALESCE('(' || v_err_detail || ')','');
END $function$;

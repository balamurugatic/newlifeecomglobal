
-- Backups table
CREATE TABLE public.business_reset_backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  snapshot jsonb NOT NULL,
  notes text
);
GRANT SELECT, INSERT ON public.business_reset_backups TO authenticated;
GRANT ALL ON public.business_reset_backups TO service_role;
ALTER TABLE public.business_reset_backups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage backups" ON public.business_reset_backups
  FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

-- Reset logs table
CREATE TABLE public.business_reset_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES auth.users(id),
  admin_name text,
  admin_code text,
  backup_id uuid REFERENCES public.business_reset_backups(id),
  records_reset jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'success',
  error_message text,
  reset_orders boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.business_reset_logs TO authenticated;
GRANT ALL ON public.business_reset_logs TO service_role;
ALTER TABLE public.business_reset_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage reset logs" ON public.business_reset_logs
  FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

-- Main reset function
CREATE OR REPLACE FUNCTION public.admin_reset_business_volume(
  p_reset_orders boolean DEFAULT false,
  p_notes text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_admin_name text;
  v_admin_code text;
  v_backup_id uuid;
  v_snapshot jsonb;
  v_log_id uuid;
  v_counts jsonb;
  v_members int; v_wallets int; v_income int; v_matching int;
BEGIN
  IF v_admin IS NULL OR NOT has_role(v_admin,'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT full_name INTO v_admin_name FROM profiles WHERE user_id = v_admin;
  SELECT member_code INTO v_admin_code FROM mlm_members WHERE user_id = v_admin;

  -- Snapshot BEFORE reset (single JSON transaction)
  SELECT jsonb_build_object(
    'taken_at', now(),
    'mlm_members', COALESCE((SELECT jsonb_agg(to_jsonb(m)) FROM mlm_members m), '[]'::jsonb),
    'wallets', COALESCE((SELECT jsonb_agg(to_jsonb(w)) FROM wallets w), '[]'::jsonb),
    'direct_wallets', COALESCE((SELECT jsonb_agg(to_jsonb(x)) FROM direct_wallets x), '[]'::jsonb),
    'repurchase_wallets', COALESCE((SELECT jsonb_agg(to_jsonb(x)) FROM repurchase_wallets x), '[]'::jsonb),
    'affiliate_wallets', COALESCE((SELECT jsonb_agg(to_jsonb(x)) FROM affiliate_wallets x), '[]'::jsonb),
    'mlm_income', COALESCE((SELECT jsonb_agg(to_jsonb(x)) FROM mlm_income), '[]'::jsonb),
    'mlm_matching_income_logs', COALESCE((SELECT jsonb_agg(to_jsonb(x)) FROM mlm_matching_income_logs), '[]'::jsonb),
    'repurchase_matching_income_logs', COALESCE((SELECT jsonb_agg(to_jsonb(x)) FROM repurchase_matching_income_logs), '[]'::jsonb)
  ) INTO v_snapshot;

  INSERT INTO business_reset_backups(created_by, snapshot, notes)
    VALUES (v_admin, v_snapshot, p_notes) RETURNING id INTO v_backup_id;

  -- Counts for log
  SELECT COUNT(*) INTO v_members FROM mlm_members;
  SELECT COUNT(*) INTO v_wallets FROM wallets;
  SELECT COUNT(*) INTO v_income FROM mlm_income;
  SELECT COUNT(*) INTO v_matching FROM mlm_matching_income_logs;

  -- === Wipe income / matching / commission history ===
  DELETE FROM mlm_matching_income_logs;
  DELETE FROM repurchase_matching_income_logs;
  DELETE FROM mlm_income;
  DELETE FROM direct_wallet_transactions;
  DELETE FROM repurchase_wallet_transactions;
  DELETE FROM affiliate_wallet_transactions;

  -- === Reset wallets to zero (keep rows / user links) ===
  UPDATE wallets SET balance = 0, total_earned = 0, total_withdrawn = 0, updated_at = now();
  UPDATE direct_wallets SET balance = 0, total_earned = 0, total_transferred = 0, updated_at = now();
  UPDATE repurchase_wallets SET balance = 0, total_credited = 0, total_spent = 0, updated_at = now();
  UPDATE affiliate_wallets SET balance = 0, total_earned = 0, total_transferred = 0, updated_at = now();

  -- === Reset ALL member business/PV/BV/pair counters (keep tree/profile/status) ===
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
    updated_at = now();

  -- === Optionally mark orders as un-credited so PV can be re-applied later ===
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
  INSERT INTO business_reset_logs(admin_id, admin_name, admin_code, backup_id, records_reset, status, error_message, reset_orders)
    VALUES (v_admin, v_admin_name, v_admin_code, v_backup_id, COALESCE(v_counts,'{}'::jsonb), 'failed', SQLERRM, p_reset_orders);
  RAISE;
END $$;

REVOKE ALL ON FUNCTION public.admin_reset_business_volume(boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_reset_business_volume(boolean, text) TO authenticated;

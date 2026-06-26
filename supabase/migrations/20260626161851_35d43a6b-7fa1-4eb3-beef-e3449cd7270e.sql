
-- =========================================================
-- Service Center Wallet System
-- =========================================================

-- 1. Settings (commission per E-PIN)
CREATE TABLE IF NOT EXISTS public.service_center_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_per_epin numeric NOT NULL DEFAULT 100,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.service_center_settings TO authenticated;
GRANT ALL ON public.service_center_settings TO service_role;
ALTER TABLE public.service_center_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone authenticated can read sc settings" ON public.service_center_settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage sc settings" ON public.service_center_settings
  FOR ALL TO authenticated USING (has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_sc_settings_updated BEFORE UPDATE ON public.service_center_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.service_center_settings (commission_per_epin) VALUES (100);

-- 2. Wallets
CREATE TABLE IF NOT EXISTS public.service_center_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  center_id uuid NOT NULL UNIQUE REFERENCES public.service_centers(id) ON DELETE CASCADE,
  balance numeric NOT NULL DEFAULT 0,
  total_earned numeric NOT NULL DEFAULT 0,
  total_withdrawn numeric NOT NULL DEFAULT 0,
  locked_amount numeric NOT NULL DEFAULT 0,
  total_epins_used integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.service_center_wallets TO authenticated;
GRANT ALL ON public.service_center_wallets TO service_role;
ALTER TABLE public.service_center_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Center reads own wallet" ON public.service_center_wallets
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.service_centers sc WHERE sc.id = center_id AND sc.user_id = auth.uid())
    OR has_role(auth.uid(),'admin'::app_role)
  );
CREATE TRIGGER trg_sc_wallets_updated BEFORE UPDATE ON public.service_center_wallets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Wallet transactions
CREATE TABLE IF NOT EXISTS public.service_center_wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  center_id uuid NOT NULL REFERENCES public.service_centers(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('credit','debit')),
  amount numeric NOT NULL,
  source text NOT NULL, -- 'epin_commission' | 'withdrawal' | 'withdrawal_refund' | 'admin_adjustment'
  epin_id uuid REFERENCES public.epins(id) ON DELETE SET NULL,
  related_user_id uuid,
  related_user_name text,
  related_member_code text,
  related_package text,
  withdrawal_request_id uuid,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.service_center_wallet_transactions TO authenticated;
GRANT ALL ON public.service_center_wallet_transactions TO service_role;
ALTER TABLE public.service_center_wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Center reads own wallet txns" ON public.service_center_wallet_transactions
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.service_centers sc WHERE sc.id = center_id AND sc.user_id = auth.uid())
    OR has_role(auth.uid(),'admin'::app_role)
  );
CREATE INDEX idx_sc_wallet_txns_center ON public.service_center_wallet_transactions(center_id, created_at DESC);

-- 4. Bank details
CREATE TABLE IF NOT EXISTS public.service_center_bank_details (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  center_id uuid NOT NULL UNIQUE REFERENCES public.service_centers(id) ON DELETE CASCADE,
  account_holder text NOT NULL,
  bank_name text NOT NULL,
  account_number text NOT NULL,
  ifsc_code text NOT NULL,
  upi_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.service_center_bank_details TO authenticated;
GRANT ALL ON public.service_center_bank_details TO service_role;
ALTER TABLE public.service_center_bank_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Center manages own bank" ON public.service_center_bank_details
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.service_centers sc WHERE sc.id = center_id AND sc.user_id = auth.uid())
    OR has_role(auth.uid(),'admin'::app_role)
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.service_centers sc WHERE sc.id = center_id AND sc.user_id = auth.uid())
    OR has_role(auth.uid(),'admin'::app_role)
  );
CREATE TRIGGER trg_sc_bank_updated BEFORE UPDATE ON public.service_center_bank_details
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Withdrawal requests
CREATE TABLE IF NOT EXISTS public.service_center_withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  center_id uuid NOT NULL REFERENCES public.service_centers(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid')),
  admin_notes text,
  bank_snapshot jsonb,
  processed_by uuid,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.service_center_withdrawal_requests TO authenticated;
GRANT ALL ON public.service_center_withdrawal_requests TO service_role;
ALTER TABLE public.service_center_withdrawal_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Center reads own withdrawals" ON public.service_center_withdrawal_requests
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.service_centers sc WHERE sc.id = center_id AND sc.user_id = auth.uid())
    OR has_role(auth.uid(),'admin'::app_role)
  );
CREATE POLICY "Admin updates withdrawals" ON public.service_center_withdrawal_requests
  FOR UPDATE TO authenticated USING (has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_sc_wd_updated BEFORE UPDATE ON public.service_center_withdrawal_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- Helper functions
-- =========================================================

CREATE OR REPLACE FUNCTION public.ensure_service_center_wallet(p_center_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM service_center_wallets WHERE center_id=p_center_id;
  IF v_id IS NULL THEN
    INSERT INTO service_center_wallets(center_id) VALUES(p_center_id) RETURNING id INTO v_id;
  END IF;
  RETURN v_id;
END $$;

-- Credit E-PIN commission to a service center (idempotent per epin_id)
CREATE OR REPLACE FUNCTION public.credit_service_center_commission(
  p_center_id uuid,
  p_epin_id uuid,
  p_user_id uuid,
  p_user_name text,
  p_member_code text,
  p_package text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_amount numeric; v_exists boolean;
BEGIN
  IF p_center_id IS NULL OR p_epin_id IS NULL THEN
    RETURN jsonb_build_object('skipped','missing_input');
  END IF;
  SELECT EXISTS(SELECT 1 FROM service_center_wallet_transactions
                WHERE epin_id=p_epin_id AND source='epin_commission') INTO v_exists;
  IF v_exists THEN RETURN jsonb_build_object('skipped','already_credited'); END IF;

  SELECT commission_per_epin INTO v_amount FROM service_center_settings ORDER BY updated_at DESC LIMIT 1;
  v_amount := COALESCE(v_amount, 0);
  IF v_amount <= 0 THEN RETURN jsonb_build_object('skipped','zero_commission'); END IF;

  PERFORM ensure_service_center_wallet(p_center_id);
  UPDATE service_center_wallets
     SET balance = balance + v_amount,
         total_earned = total_earned + v_amount,
         total_epins_used = total_epins_used + 1,
         updated_at = now()
   WHERE center_id = p_center_id;

  INSERT INTO service_center_wallet_transactions(
    center_id, direction, amount, source, epin_id,
    related_user_id, related_user_name, related_member_code, related_package, description
  ) VALUES (
    p_center_id, 'credit', v_amount, 'epin_commission', p_epin_id,
    p_user_id, p_user_name, p_member_code, p_package,
    'E-PIN commission for ' || COALESCE(p_user_name,'user')
  );

  RETURN jsonb_build_object('credited', v_amount);
END $$;

-- Service center requests a withdrawal (locks balance)
CREATE OR REPLACE FUNCTION public.request_service_center_withdrawal(p_amount numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_center service_centers%ROWTYPE; v_w service_center_wallets%ROWTYPE; v_bank service_center_bank_details%ROWTYPE; v_req_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  SELECT * INTO v_center FROM service_centers WHERE user_id = auth.uid() AND status='active';
  IF NOT FOUND THEN RAISE EXCEPTION 'No active service center'; END IF;

  SELECT * INTO v_bank FROM service_center_bank_details WHERE center_id = v_center.id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Add bank details before requesting withdrawal'; END IF;

  PERFORM ensure_service_center_wallet(v_center.id);
  SELECT * INTO v_w FROM service_center_wallets WHERE center_id = v_center.id FOR UPDATE;
  IF (v_w.balance - v_w.locked_amount) < p_amount THEN
    RAISE EXCEPTION 'Insufficient available balance';
  END IF;

  UPDATE service_center_wallets SET locked_amount = locked_amount + p_amount, updated_at=now()
    WHERE center_id = v_center.id;

  INSERT INTO service_center_withdrawal_requests(center_id, amount, bank_snapshot)
    VALUES (v_center.id, p_amount, to_jsonb(v_bank)) RETURNING id INTO v_req_id;

  RETURN jsonb_build_object('success', true, 'request_id', v_req_id);
END $$;

-- Admin approves/rejects withdrawal
CREATE OR REPLACE FUNCTION public.process_service_center_withdrawal(
  p_request_id uuid, p_action text, p_notes text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_req service_center_withdrawal_requests%ROWTYPE;
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT * INTO v_req FROM service_center_withdrawal_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF v_req.status <> 'pending' THEN RAISE EXCEPTION 'Request already processed'; END IF;

  IF p_action = 'approve' THEN
    UPDATE service_center_wallets SET
      balance = balance - v_req.amount,
      locked_amount = GREATEST(locked_amount - v_req.amount, 0),
      total_withdrawn = total_withdrawn + v_req.amount,
      updated_at = now()
    WHERE center_id = v_req.center_id;

    INSERT INTO service_center_wallet_transactions(center_id, direction, amount, source, withdrawal_request_id, description)
      VALUES (v_req.center_id, 'debit', v_req.amount, 'withdrawal', p_request_id, COALESCE(p_notes,'Withdrawal approved'));

    UPDATE service_center_withdrawal_requests SET status='paid', admin_notes=p_notes,
      processed_by=auth.uid(), processed_at=now() WHERE id=p_request_id;
    RETURN jsonb_build_object('success',true,'status','paid');
  ELSIF p_action = 'reject' THEN
    UPDATE service_center_wallets SET
      locked_amount = GREATEST(locked_amount - v_req.amount, 0),
      updated_at = now()
    WHERE center_id = v_req.center_id;

    INSERT INTO service_center_wallet_transactions(center_id, direction, amount, source, withdrawal_request_id, description)
      VALUES (v_req.center_id, 'credit', 0, 'withdrawal_refund', p_request_id, 'Withdrawal rejected: ' || COALESCE(p_notes,''));

    UPDATE service_center_withdrawal_requests SET status='rejected', admin_notes=p_notes,
      processed_by=auth.uid(), processed_at=now() WHERE id=p_request_id;
    RETURN jsonb_build_object('success',true,'status','rejected');
  ELSE
    RAISE EXCEPTION 'Invalid action';
  END IF;
END $$;

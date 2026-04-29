
-- ============ DIRECT REFERRAL WALLET ============
CREATE TABLE public.direct_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  balance numeric NOT NULL DEFAULT 0,
  total_earned numeric NOT NULL DEFAULT 0,
  total_transferred numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.direct_wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own direct wallet" ON public.direct_wallets
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage all direct wallets" ON public.direct_wallets
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_direct_wallets_updated_at
  BEFORE UPDATE ON public.direct_wallets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ DIRECT WALLET TRANSACTIONS ============
CREATE TABLE public.direct_wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  referred_user_id uuid,
  event_type text NOT NULL CHECK (event_type IN ('member_activation','product_order','admin_adjustment','transfer_to_main')),
  source_ref_id uuid,
  package_type text,
  amount numeric NOT NULL,
  direction text NOT NULL DEFAULT 'credit' CHECK (direction IN ('credit','debit')),
  description text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.direct_wallet_transactions ENABLE ROW LEVEL SECURITY;

-- prevent duplicate auto-credit for the same referral event
CREATE UNIQUE INDEX uq_direct_txn_referral_event
  ON public.direct_wallet_transactions (user_id, referred_user_id, event_type, source_ref_id)
  WHERE event_type IN ('member_activation','product_order') AND direction = 'credit';

CREATE INDEX idx_direct_txn_user ON public.direct_wallet_transactions(user_id, created_at DESC);

CREATE POLICY "Users view own direct txns" ON public.direct_wallet_transactions
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage all direct txns" ON public.direct_wallet_transactions
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- ============ COMMISSION SETTINGS ============
CREATE TABLE public.direct_referral_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enabled boolean NOT NULL DEFAULT true,
  global_mode text NOT NULL DEFAULT 'flat' CHECK (global_mode IN ('flat','percent')),
  global_value numeric NOT NULL DEFAULT 500,
  credit_on_activation boolean NOT NULL DEFAULT true,
  credit_on_order boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.direct_referral_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone read referral settings" ON public.direct_referral_settings
  FOR SELECT USING (true);
CREATE POLICY "Admins manage referral settings" ON public.direct_referral_settings
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.direct_referral_settings (enabled, global_mode, global_value)
VALUES (true, 'flat', 500);

-- per-package overrides keyed by package code (e.g., '4999','9999')
CREATE TABLE public.direct_referral_package_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_code text NOT NULL UNIQUE,
  mode text NOT NULL DEFAULT 'flat' CHECK (mode IN ('flat','percent')),
  value numeric NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.direct_referral_package_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone read package overrides" ON public.direct_referral_package_overrides
  FOR SELECT USING (true);
CREATE POLICY "Admins manage package overrides" ON public.direct_referral_package_overrides
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.direct_referral_package_overrides (package_code, mode, value)
VALUES ('4999','flat',500), ('9999','flat',1000);

-- ============ HELPER: ensure direct wallet exists ============
CREATE OR REPLACE FUNCTION public.ensure_direct_wallet(p_user_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM direct_wallets WHERE user_id = p_user_id;
  IF v_id IS NULL THEN
    INSERT INTO direct_wallets(user_id) VALUES (p_user_id) RETURNING id INTO v_id;
  END IF;
  RETURN v_id;
END; $$;

-- ============ CORE: credit direct referral ============
CREATE OR REPLACE FUNCTION public.credit_direct_referral(
  p_referred_user_id uuid,
  p_event_type text,
  p_source_ref_id uuid,
  p_package_code text,
  p_basis_amount numeric DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_settings direct_referral_settings%ROWTYPE;
  v_override direct_referral_package_overrides%ROWTYPE;
  v_sponsor_user_id uuid;
  v_sponsor_member_id uuid;
  v_amount numeric := 0;
  v_mode text;
  v_value numeric;
  v_basis numeric;
BEGIN
  SELECT * INTO v_settings FROM direct_referral_settings ORDER BY updated_at DESC LIMIT 1;
  IF NOT FOUND OR NOT v_settings.enabled THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'disabled');
  END IF;
  IF p_event_type = 'member_activation' AND NOT v_settings.credit_on_activation THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'activation_disabled');
  END IF;
  IF p_event_type = 'product_order' AND NOT v_settings.credit_on_order THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'order_disabled');
  END IF;

  -- Find sponsor of the referred user
  SELECT m.sponsor_id INTO v_sponsor_member_id FROM mlm_members m WHERE m.user_id = p_referred_user_id;
  IF v_sponsor_member_id IS NULL THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'no_sponsor');
  END IF;
  SELECT user_id INTO v_sponsor_user_id FROM mlm_members WHERE id = v_sponsor_member_id;
  IF v_sponsor_user_id IS NULL THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'sponsor_user_missing');
  END IF;

  -- Resolve commission rule
  SELECT * INTO v_override FROM direct_referral_package_overrides
    WHERE package_code = p_package_code AND enabled = true;
  IF FOUND THEN
    v_mode := v_override.mode; v_value := v_override.value;
  ELSE
    v_mode := v_settings.global_mode; v_value := v_settings.global_value;
  END IF;

  IF v_mode = 'flat' THEN
    v_amount := v_value;
  ELSE
    v_basis := COALESCE(p_basis_amount,
      CASE WHEN p_package_code = '9999' THEN 9999 WHEN p_package_code = '4999' THEN 4999 ELSE 0 END);
    v_amount := ROUND(v_basis * v_value / 100.0, 2);
  END IF;

  IF v_amount <= 0 THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'zero_amount');
  END IF;

  PERFORM ensure_direct_wallet(v_sponsor_user_id);

  -- Insert (uniqueness prevents duplicates)
  BEGIN
    INSERT INTO direct_wallet_transactions(
      user_id, referred_user_id, event_type, source_ref_id, package_type, amount, direction, description
    ) VALUES (
      v_sponsor_user_id, p_referred_user_id, p_event_type, p_source_ref_id, p_package_code, v_amount, 'credit',
      'Direct referral: ' || p_event_type || ' (' || COALESCE(p_package_code,'-') || ')'
    );
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'duplicate');
  END;

  UPDATE direct_wallets SET
    balance = balance + v_amount,
    total_earned = total_earned + v_amount,
    updated_at = now()
  WHERE user_id = v_sponsor_user_id;

  RETURN jsonb_build_object('credited', true, 'amount', v_amount, 'sponsor_user_id', v_sponsor_user_id);
END; $$;

-- ============ TRIGGER: auto-credit on MLM activation ============
CREATE OR REPLACE FUNCTION public.trg_direct_referral_on_activation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.registration_status = 'approved')
     OR (TG_OP = 'UPDATE' AND NEW.registration_status = 'approved'
         AND COALESCE(OLD.registration_status,'') <> 'approved') THEN
    PERFORM credit_direct_referral(NEW.user_id, 'member_activation', NEW.id, NEW.join_package, NULL);
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS direct_referral_on_activation ON public.mlm_members;
CREATE TRIGGER direct_referral_on_activation
  AFTER INSERT OR UPDATE ON public.mlm_members
  FOR EACH ROW EXECUTE FUNCTION public.trg_direct_referral_on_activation();

-- ============ TRANSFER to main wallet ============
CREATE OR REPLACE FUNCTION public.transfer_direct_to_main(p_amount numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_bal numeric;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;

  SELECT balance INTO v_bal FROM direct_wallets WHERE user_id = v_user FOR UPDATE;
  IF v_bal IS NULL OR v_bal < p_amount THEN RAISE EXCEPTION 'Insufficient direct wallet balance'; END IF;

  UPDATE direct_wallets SET
    balance = balance - p_amount,
    total_transferred = total_transferred + p_amount,
    updated_at = now()
  WHERE user_id = v_user;

  INSERT INTO direct_wallet_transactions(user_id, event_type, amount, direction, description, created_by)
    VALUES (v_user, 'transfer_to_main', p_amount, 'debit', 'Transferred to main wallet', v_user);

  -- ensure wallets row exists
  INSERT INTO wallets(user_id) VALUES (v_user) ON CONFLICT (user_id) DO NOTHING;
  UPDATE wallets SET
    balance = balance + p_amount,
    total_earned = total_earned + p_amount,
    updated_at = now()
  WHERE user_id = v_user;

  RETURN jsonb_build_object('success', true, 'transferred', p_amount);
END; $$;

-- ============ ADMIN ADJUSTMENT ============
CREATE OR REPLACE FUNCTION public.admin_adjust_direct_wallet(
  p_user_id uuid, p_amount numeric, p_note text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid := auth.uid();
BEGIN
  IF NOT has_role(v_admin, 'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  PERFORM ensure_direct_wallet(p_user_id);

  INSERT INTO direct_wallet_transactions(user_id, event_type, amount, direction, description, created_by)
    VALUES (p_user_id, 'admin_adjustment', ABS(p_amount),
            CASE WHEN p_amount >= 0 THEN 'credit' ELSE 'debit' END,
            COALESCE(p_note, 'Admin adjustment'), v_admin);

  UPDATE direct_wallets SET
    balance = balance + p_amount,
    total_earned = total_earned + GREATEST(p_amount, 0),
    updated_at = now()
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object('success', true);
END; $$;

-- ============ WEEKLY REPORT SNAPSHOTS ============
CREATE TABLE public.weekly_report_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  scope text NOT NULL CHECK (scope IN ('user_sales','user_income','admin_global')),
  week_tag text NOT NULL,
  week_start date NOT NULL,
  week_end date NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  pdf_path text,
  excel_path text,
  generated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.weekly_report_snapshots ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_weekly_snap_user_week ON public.weekly_report_snapshots(user_id, week_tag);

CREATE POLICY "Users view own snapshots" ON public.weekly_report_snapshots
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage all snapshots" ON public.weekly_report_snapshots
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- ============ STORAGE: report archives ============
INSERT INTO storage.buckets (id, name, public) VALUES ('report-archives','report-archives', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users read own report files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'report-archives'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR has_role(auth.uid(), 'admin'::app_role))
  );
CREATE POLICY "Admins manage report files" ON storage.objects
  FOR ALL USING (bucket_id = 'report-archives' AND has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (bucket_id = 'report-archives' AND has_role(auth.uid(), 'admin'::app_role));

-- Backfill direct_wallets for existing users
INSERT INTO public.direct_wallets (user_id)
SELECT user_id FROM public.wallets
ON CONFLICT (user_id) DO NOTHING;

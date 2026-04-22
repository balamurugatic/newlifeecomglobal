
-- ============================================
-- Payout Settings (single row)
-- ============================================
CREATE TABLE public.payout_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  min_payout_amount numeric NOT NULL DEFAULT 1000,
  payout_day_of_week integer NOT NULL DEFAULT 0, -- 0=Sunday
  auto_payout_enabled boolean NOT NULL DEFAULT true,
  manual_review_threshold integer NOT NULL DEFAULT 2, -- payout count below this = manual review
  payout_mode text NOT NULL DEFAULT 'razorpayx', -- 'razorpayx' or 'stub'
  notify_email boolean NOT NULL DEFAULT true,
  notify_whatsapp boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.payout_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read payout settings"
  ON public.payout_settings FOR SELECT USING (true);

CREATE POLICY "Admins manage payout settings"
  ON public.payout_settings FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.payout_settings (min_payout_amount, payout_day_of_week, auto_payout_enabled, manual_review_threshold)
VALUES (1000, 0, true, 2);

-- ============================================
-- Payout Requests (the central table)
-- ============================================
CREATE TABLE public.payout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending, manual_review, processing, paid, failed, rejected
  payout_count_at_creation integer NOT NULL DEFAULT 0,
  is_auto boolean NOT NULL DEFAULT false,
  week_tag text NOT NULL, -- e.g., '2026-W17'
  -- Bank/UPI snapshot at time of request
  bank_name text,
  account_number text,
  ifsc_code text,
  upi_id text,
  account_holder_name text,
  -- Razorpay
  razorpay_payout_id text,
  razorpay_fund_account_id text,
  transaction_id text,
  failure_reason text,
  -- Admin
  admin_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  processed_at timestamptz,
  paid_at timestamptz,
  receipt_path text, -- storage path of PDF receipt
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_tag)
);

CREATE INDEX idx_payout_requests_user ON public.payout_requests(user_id);
CREATE INDEX idx_payout_requests_status ON public.payout_requests(status);
CREATE INDEX idx_payout_requests_week ON public.payout_requests(week_tag);

ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own payouts"
  ON public.payout_requests FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins manage all payouts"
  ON public.payout_requests FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_payout_requests_updated_at
  BEFORE UPDATE ON public.payout_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- Payout Logs (append-only audit)
-- ============================================
CREATE TABLE public.payout_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_request_id uuid NOT NULL REFERENCES public.payout_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  action text NOT NULL, -- created, status_change, gateway_response, admin_action, notification_sent
  from_status text,
  to_status text,
  details jsonb DEFAULT '{}'::jsonb,
  performed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_payout_logs_request ON public.payout_logs(payout_request_id);

ALTER TABLE public.payout_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own payout logs"
  ON public.payout_logs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins manage all payout logs"
  ON public.payout_logs FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- ============================================
-- Fraud Flags
-- ============================================
CREATE TABLE public.fraud_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  is_blocked boolean NOT NULL DEFAULT false,
  reason text,
  flagged_by uuid,
  flagged_at timestamptz NOT NULL DEFAULT now(),
  notes text
);

ALTER TABLE public.fraud_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage fraud flags"
  ON public.fraud_flags FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users view own fraud flag"
  ON public.fraud_flags FOR SELECT
  USING (auth.uid() = user_id);

-- ============================================
-- Add link from withdrawal_requests to payout_requests (optional bridge)
-- ============================================
ALTER TABLE public.withdrawal_requests
  ADD COLUMN IF NOT EXISTS payout_request_id uuid REFERENCES public.payout_requests(id) ON DELETE SET NULL;

-- ============================================
-- Payout receipts storage bucket (private)
-- ============================================
INSERT INTO storage.buckets (id, name, public) 
VALUES ('payout-receipts', 'payout-receipts', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users view own payout receipts"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'payout-receipts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Admins manage payout receipts"
  ON storage.objects FOR ALL
  USING (bucket_id = 'payout-receipts' AND has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (bucket_id = 'payout-receipts' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role inserts payout receipts"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'payout-receipts');

-- ============================================
-- Helper function: compute current week tag (ISO week)
-- ============================================
CREATE OR REPLACE FUNCTION public.current_week_tag()
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT to_char(now() AT TIME ZONE 'Asia/Kolkata', 'IYYY"-W"IW')
$$;

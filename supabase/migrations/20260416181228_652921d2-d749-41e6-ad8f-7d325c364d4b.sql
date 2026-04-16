-- 1. Extend profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS photo_url text,
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS address text;

-- 2. user_kyc table
CREATE TABLE IF NOT EXISTS public.user_kyc (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  aadhar_front_url text,
  aadhar_back_url text,
  pan_url text,
  photo_url text,
  aadhar_number text,
  pan_number text,
  status text NOT NULL DEFAULT 'not_submitted',
  rejection_reason text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_kyc ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own kyc" ON public.user_kyc
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own kyc" ON public.user_kyc
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own kyc" ON public.user_kyc
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all kyc" ON public.user_kyc
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_user_kyc_updated_at
  BEFORE UPDATE ON public.user_kyc
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. user_bank_details table
CREATE TABLE IF NOT EXISTS public.user_bank_details (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  account_holder_name text NOT NULL,
  bank_name text NOT NULL,
  account_number text NOT NULL,
  ifsc_code text NOT NULL,
  upi_id text,
  status text NOT NULL DEFAULT 'pending',
  rejection_reason text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_bank_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own bank" ON public.user_bank_details
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own bank" ON public.user_bank_details
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own bank" ON public.user_bank_details
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all bank" ON public.user_bank_details
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_user_bank_updated_at
  BEFORE UPDATE ON public.user_bank_details
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Storage bucket for KYC documents (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('kyc-documents', 'kyc-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users can upload own kyc docs" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'kyc-documents' AND auth.uid()::text = (storage.foldername(name))[1]
  );
CREATE POLICY "Users can view own kyc docs" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'kyc-documents' AND auth.uid()::text = (storage.foldername(name))[1]
  );
CREATE POLICY "Users can update own kyc docs" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'kyc-documents' AND auth.uid()::text = (storage.foldername(name))[1]
  );
CREATE POLICY "Admins can read all kyc docs" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'kyc-documents' AND has_role(auth.uid(), 'admin'::app_role)
  );

-- 5. Block withdrawal_requests insert unless KYC + Bank both approved
CREATE OR REPLACE FUNCTION public.enforce_withdrawal_approvals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kyc_status text;
  v_bank_status text;
BEGIN
  -- Allow admins to bypass (e.g., manual entries)
  IF has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  SELECT status INTO v_kyc_status FROM user_kyc WHERE user_id = NEW.user_id;
  SELECT status INTO v_bank_status FROM user_bank_details WHERE user_id = NEW.user_id;

  IF v_kyc_status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'KYC not approved. Please complete and get KYC approved before withdrawing.';
  END IF;

  IF v_bank_status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'Bank details not approved. Please add and get bank details approved before withdrawing.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_withdrawal_approvals ON public.withdrawal_requests;
CREATE TRIGGER trg_enforce_withdrawal_approvals
  BEFORE INSERT ON public.withdrawal_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_withdrawal_approvals();
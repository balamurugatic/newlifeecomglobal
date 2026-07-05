
CREATE TABLE IF NOT EXISTS public.verification_status_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_table TEXT NOT NULL,             -- 'user_bank_details' or 'user_kyc'
  target_row_id UUID NOT NULL,            -- id of the audited row
  target_user_id UUID NOT NULL,           -- member the record belongs to
  changed_by UUID,                        -- admin who made the change (auth.uid())
  old_status TEXT,
  new_status TEXT,
  old_rejection_reason TEXT,
  new_rejection_reason TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.verification_status_audit TO authenticated;
GRANT ALL ON public.verification_status_audit TO service_role;

ALTER TABLE public.verification_status_audit ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view verification audit"
  ON public.verification_status_audit
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS idx_verification_status_audit_user
  ON public.verification_status_audit (target_user_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_status_audit_table
  ON public.verification_status_audit (target_table, changed_at DESC);

-- Bank details audit trigger
CREATE OR REPLACE FUNCTION public.log_bank_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
    INSERT INTO public.verification_status_audit(
      target_table, target_row_id, target_user_id, changed_by,
      old_status, new_status, old_rejection_reason, new_rejection_reason
    ) VALUES (
      'user_bank_details', NEW.id, NEW.user_id, auth.uid(),
      OLD.status, NEW.status, OLD.rejection_reason, NEW.rejection_reason
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_bank_status_change ON public.user_bank_details;
CREATE TRIGGER trg_log_bank_status_change
  AFTER UPDATE ON public.user_bank_details
  FOR EACH ROW EXECUTE FUNCTION public.log_bank_status_change();

-- KYC audit trigger
CREATE OR REPLACE FUNCTION public.log_kyc_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
    INSERT INTO public.verification_status_audit(
      target_table, target_row_id, target_user_id, changed_by,
      old_status, new_status, old_rejection_reason, new_rejection_reason
    ) VALUES (
      'user_kyc', NEW.id, NEW.user_id, auth.uid(),
      OLD.status, NEW.status, OLD.rejection_reason, NEW.rejection_reason
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_kyc_status_change ON public.user_kyc;
CREATE TRIGGER trg_log_kyc_status_change
  AFTER UPDATE ON public.user_kyc
  FOR EACH ROW EXECUTE FUNCTION public.log_kyc_status_change();

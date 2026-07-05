
-- 1. mlm_settings: restrict SELECT to admins
DROP POLICY IF EXISTS "Authenticated read mlm settings" ON public.mlm_settings;
CREATE POLICY "Admins read mlm settings" ON public.mlm_settings
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 2. mlm_withdrawal_settings: restrict SELECT to admins
DROP POLICY IF EXISTS "Auth read withdrawal settings" ON public.mlm_withdrawal_settings;
CREATE POLICY "Admins read withdrawal settings" ON public.mlm_withdrawal_settings
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 3. user_bank_details: block self-approval via trigger
CREATE OR REPLACE FUNCTION public.prevent_bank_status_self_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at THEN
      RAISE EXCEPTION 'Only admins can change bank verification status or review fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_bank_status_self_update ON public.user_bank_details;
CREATE TRIGGER trg_prevent_bank_status_self_update
  BEFORE UPDATE ON public.user_bank_details
  FOR EACH ROW EXECUTE FUNCTION public.prevent_bank_status_self_update();

-- 4. user_kyc: block self-approval via trigger
CREATE OR REPLACE FUNCTION public.prevent_kyc_status_self_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at THEN
      RAISE EXCEPTION 'Only admins can change KYC verification status or review fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_kyc_status_self_update ON public.user_kyc;
CREATE TRIGGER trg_prevent_kyc_status_self_update
  BEFORE UPDATE ON public.user_kyc
  FOR EACH ROW EXECUTE FUNCTION public.prevent_kyc_status_self_update();

-- 5. epins: restrict service center updates to marking as used only
CREATE OR REPLACE FUNCTION public.restrict_epin_center_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  -- Non-admins (service centers) may only mark 'available' -> 'used' and set assigned_to_user/used_at
  IF NEW.pin_code IS DISTINCT FROM OLD.pin_code
     OR NEW.assigned_to_center IS DISTINCT FROM OLD.assigned_to_center
     OR NEW.tier IS DISTINCT FROM OLD.tier
     OR NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.expires_at IS DISTINCT FROM OLD.expires_at THEN
    RAISE EXCEPTION 'Service centers cannot modify protected e-pin fields';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (OLD.status = 'available' AND NEW.status = 'used') THEN
    RAISE EXCEPTION 'Service centers can only transition an e-pin from available to used';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_epin_center_update ON public.epins;
CREATE TRIGGER trg_restrict_epin_center_update
  BEFORE UPDATE ON public.epins
  FOR EACH ROW EXECUTE FUNCTION public.restrict_epin_center_update();

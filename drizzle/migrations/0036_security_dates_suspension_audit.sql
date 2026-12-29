-- Security hardening: trustworthy record dates, suspended accounts, audit trail,
-- officer letter references, service-centre 2FA, affiliate wallet helper.

-- 1. Record dates are set by the database, never by the browser.
CREATE OR REPLACE FUNCTION public.pin_created_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  -- Backend jobs and migrations (no browser role) keep full control.
  IF coalesce(auth.role(), '') NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
  ELSE
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS trg_pin_created_at ON public.orders;
CREATE TRIGGER trg_pin_created_at BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
DROP TRIGGER IF EXISTS trg_pin_created_at ON public.crm_leads;
CREATE TRIGGER trg_pin_created_at BEFORE INSERT OR UPDATE ON public.crm_leads
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
DROP TRIGGER IF EXISTS trg_pin_created_at ON public.distributor_leads;
CREATE TRIGGER trg_pin_created_at BEFORE INSERT OR UPDATE ON public.distributor_leads
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
DROP TRIGGER IF EXISTS trg_pin_created_at ON public.admin_activity_logs;
CREATE TRIGGER trg_pin_created_at BEFORE INSERT OR UPDATE ON public.admin_activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();

-- 2. Audit rows can only be written under the writer's own identity.
ALTER POLICY "Admins write activity logs" ON public.admin_activity_logs
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) AND admin_id = auth.uid());

-- 3. Suspended or trashed accounts cannot edit their profile.
ALTER POLICY "Users can update own profile" ON public.profiles
  USING (auth.uid() = user_id AND suspended_at IS NULL AND deleted_at IS NULL)
  WITH CHECK (auth.uid() = user_id AND suspended_at IS NULL AND deleted_at IS NULL);

-- 4. Service-centre records need a completed two-step verification.
ALTER POLICY "Admins can manage service centers" ON public.service_centers
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) AND admin_2fa_satisfied())
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) AND admin_2fa_satisfied());

-- 5. Appointment-letter references are readable by admins only.
REVOKE SELECT ON public.compliance_officers FROM anon, authenticated;
GRANT SELECT (id, officer_type, name, designation, email, mobile, address,
              appointment_date, effective_date, status, created_at, updated_at)
  ON public.compliance_officers TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_compliance_officers()
RETURNS SETOF public.compliance_officers
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Admins only';
  END IF;
  RETURN QUERY SELECT * FROM public.compliance_officers ORDER BY created_at DESC;
END $fn$;
REVOKE ALL ON FUNCTION public.admin_list_compliance_officers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_compliance_officers() TO authenticated, service_role;

-- 6. The affiliate wallet helper is backend-only.
REVOKE ALL ON FUNCTION public.ensure_affiliate_wallet(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_affiliate_wallet(uuid) TO service_role;

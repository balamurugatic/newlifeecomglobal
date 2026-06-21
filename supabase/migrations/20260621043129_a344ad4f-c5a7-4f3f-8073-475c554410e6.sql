
-- ===== Registration Policy (admin-configurable) =====
CREATE TABLE IF NOT EXISTS public.registration_policy (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  allow_duplicate_mobile boolean NOT NULL DEFAULT false,
  allow_duplicate_email boolean NOT NULL DEFAULT false,
  allow_duplicate_pan boolean NOT NULL DEFAULT false,
  allow_duplicate_aadhaar boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT ON public.registration_policy TO authenticated;
GRANT ALL ON public.registration_policy TO service_role;
ALTER TABLE public.registration_policy ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone authenticated can read policy" ON public.registration_policy;
CREATE POLICY "Anyone authenticated can read policy" ON public.registration_policy
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Only admins manage policy" ON public.registration_policy;
CREATE POLICY "Only admins manage policy" ON public.registration_policy
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.registration_policy (id) SELECT gen_random_uuid()
WHERE NOT EXISTS (SELECT 1 FROM public.registration_policy);

-- ===== Audit log for duplicate/fraud attempts =====
CREATE TABLE IF NOT EXISTS public.registration_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempted_at timestamptz NOT NULL DEFAULT now(),
  attempted_by uuid,
  ip_address text,
  user_agent text,
  duplicate_field text NOT NULL,
  attempted_value_masked text,
  attempted_email text,
  attempted_mobile text,
  attempted_pan text,
  attempted_aadhaar text,
  message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT, INSERT ON public.registration_audit_logs TO authenticated;
GRANT ALL ON public.registration_audit_logs TO service_role;
ALTER TABLE public.registration_audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read audit logs" ON public.registration_audit_logs;
CREATE POLICY "Admins read audit logs" ON public.registration_audit_logs
  FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Service inserts audit logs" ON public.registration_audit_logs;
CREATE POLICY "Service inserts audit logs" ON public.registration_audit_logs
  FOR INSERT TO authenticated WITH CHECK (true);

-- ===== Normalization + uniqueness =====
-- Mobile: normalize on profiles via partial unique index on digits only
CREATE OR REPLACE FUNCTION public.norm_mobile(t text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(regexp_replace(COALESCE(t,''), '\D', '', 'g'), '')
$$;

CREATE OR REPLACE FUNCTION public.norm_alnum(t text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(upper(regexp_replace(COALESCE(t,''), '[^A-Za-z0-9]', '', 'g')), '')
$$;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_mobile_unique_active
  ON public.profiles (public.norm_mobile(mobile))
  WHERE deleted_at IS NULL AND public.norm_mobile(mobile) IS NOT NULL;

-- PAN & Aadhaar uniqueness on user_kyc (exclude rejected)
CREATE UNIQUE INDEX IF NOT EXISTS user_kyc_pan_unique_active
  ON public.user_kyc (public.norm_alnum(pan_number))
  WHERE status <> 'rejected' AND public.norm_alnum(pan_number) IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS user_kyc_aadhar_unique_active
  ON public.user_kyc (public.norm_alnum(aadhar_number))
  WHERE status <> 'rejected' AND public.norm_alnum(aadhar_number) IS NOT NULL;

-- ===== Centralized duplicate check (security definer; bypasses RLS) =====
CREATE OR REPLACE FUNCTION public.check_registration_duplicates(
  p_email text DEFAULT NULL,
  p_mobile text DEFAULT NULL,
  p_pan text DEFAULT NULL,
  p_aadhaar text DEFAULT NULL,
  p_exclude_user_id uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pol registration_policy%ROWTYPE;
  v_norm_mobile text := public.norm_mobile(p_mobile);
  v_norm_pan text := public.norm_alnum(p_pan);
  v_norm_aad text := public.norm_alnum(p_aadhaar);
  v_norm_email text := NULLIF(lower(trim(COALESCE(p_email,''))),'');
  v_conflicts jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO v_pol FROM registration_policy ORDER BY updated_at DESC LIMIT 1;

  IF v_norm_email IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_email,false) THEN
    IF EXISTS (
      SELECT 1 FROM auth.users u
      WHERE lower(u.email) = v_norm_email
        AND (p_exclude_user_id IS NULL OR u.id <> p_exclude_user_id)
    ) THEN
      v_conflicts := v_conflicts || jsonb_build_object('field','email','message','This Email Address already exists.');
    END IF;
  END IF;

  IF v_norm_mobile IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_mobile,false) THEN
    IF EXISTS (
      SELECT 1 FROM profiles p
      WHERE public.norm_mobile(p.mobile) = v_norm_mobile
        AND p.deleted_at IS NULL
        AND (p_exclude_user_id IS NULL OR p.user_id <> p_exclude_user_id)
    ) THEN
      v_conflicts := v_conflicts || jsonb_build_object('field','mobile','message','This Mobile Number is already associated with another account.');
    END IF;
  END IF;

  IF v_norm_pan IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_pan,false) THEN
    IF EXISTS (
      SELECT 1 FROM user_kyc k
      WHERE public.norm_alnum(k.pan_number) = v_norm_pan
        AND k.status <> 'rejected'
        AND (p_exclude_user_id IS NULL OR k.user_id <> p_exclude_user_id)
    ) THEN
      v_conflicts := v_conflicts || jsonb_build_object('field','pan','message','This PAN Number is already registered.');
    END IF;
  END IF;

  IF v_norm_aad IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_aadhaar,false) THEN
    IF EXISTS (
      SELECT 1 FROM user_kyc k
      WHERE public.norm_alnum(k.aadhar_number) = v_norm_aad
        AND k.status <> 'rejected'
        AND (p_exclude_user_id IS NULL OR k.user_id <> p_exclude_user_id)
    ) THEN
      v_conflicts := v_conflicts || jsonb_build_object('field','aadhaar','message','This Aadhaar Number is already registered.');
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'ok', jsonb_array_length(v_conflicts) = 0,
    'conflicts', v_conflicts
  );
END $$;

GRANT EXECUTE ON FUNCTION public.check_registration_duplicates(text,text,text,text,uuid) TO authenticated, anon, service_role;

-- ===== Trigger on user_kyc to block updates that would duplicate PAN/Aadhaar =====
CREATE OR REPLACE FUNCTION public.enforce_kyc_uniqueness()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pol registration_policy%ROWTYPE; v jsonb;
BEGIN
  SELECT * INTO v_pol FROM registration_policy ORDER BY updated_at DESC LIMIT 1;
  IF NEW.pan_number IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_pan,false) THEN
    IF EXISTS (SELECT 1 FROM user_kyc k WHERE k.user_id <> NEW.user_id
                AND public.norm_alnum(k.pan_number) = public.norm_alnum(NEW.pan_number)
                AND k.status <> 'rejected') THEN
      RAISE EXCEPTION 'This PAN Number is already registered.' USING ERRCODE = 'unique_violation';
    END IF;
  END IF;
  IF NEW.aadhar_number IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_aadhaar,false) THEN
    IF EXISTS (SELECT 1 FROM user_kyc k WHERE k.user_id <> NEW.user_id
                AND public.norm_alnum(k.aadhar_number) = public.norm_alnum(NEW.aadhar_number)
                AND k.status <> 'rejected') THEN
      RAISE EXCEPTION 'This Aadhaar Number is already registered.' USING ERRCODE = 'unique_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_enforce_kyc_uniqueness ON public.user_kyc;
CREATE TRIGGER trg_enforce_kyc_uniqueness
  BEFORE INSERT OR UPDATE ON public.user_kyc
  FOR EACH ROW EXECUTE FUNCTION public.enforce_kyc_uniqueness();

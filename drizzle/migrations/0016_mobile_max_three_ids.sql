DROP INDEX IF EXISTS public.profiles_mobile_unique_active;
CREATE INDEX IF NOT EXISTS profiles_norm_mobile_active_idx ON public.profiles (public.norm_mobile(mobile)) WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.enforce_mobile_id_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_m text := public.norm_mobile(NEW.mobile); v_pol registration_policy%ROWTYPE; v_cnt int;
BEGIN
  IF v_m IS NULL OR NEW.deleted_at IS NOT NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND public.norm_mobile(OLD.mobile) IS NOT DISTINCT FROM v_m AND OLD.deleted_at IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO v_pol FROM registration_policy ORDER BY updated_at DESC LIMIT 1;
  IF COALESCE(v_pol.allow_duplicate_mobile,false) THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('mobile_limit:' || v_m));
  SELECT count(*) INTO v_cnt FROM profiles p
   WHERE public.norm_mobile(p.mobile) = v_m AND p.deleted_at IS NULL AND p.user_id <> NEW.user_id;
  IF v_cnt >= 3 THEN
    RAISE EXCEPTION 'This Mobile Number already has the maximum of 3 Business IDs.' USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_mobile_id_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_enforce_mobile_id_limit ON public.profiles;
CREATE TRIGGER trg_enforce_mobile_id_limit BEFORE INSERT OR UPDATE OF mobile, deleted_at ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_mobile_id_limit();

CREATE OR REPLACE FUNCTION public.check_registration_duplicates(p_email text DEFAULT NULL::text, p_mobile text DEFAULT NULL::text, p_pan text DEFAULT NULL::text, p_aadhaar text DEFAULT NULL::text, p_exclude_user_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_pol registration_policy%ROWTYPE;
  v_norm_mobile text := public.norm_mobile(p_mobile);
  v_norm_pan text := public.norm_alnum(p_pan);
  v_norm_aad text := public.norm_alnum(p_aadhaar);
  v_norm_email text := NULLIF(lower(trim(COALESCE(p_email,''))),'');
  v_conflicts jsonb := '[]'::jsonb;
  v_mobile_count int := 0;
BEGIN
  SELECT * INTO v_pol FROM registration_policy ORDER BY updated_at DESC LIMIT 1;

  IF v_norm_email IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_email,false) THEN
    IF EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = v_norm_email
        AND (p_exclude_user_id IS NULL OR u.id <> p_exclude_user_id)) THEN
      v_conflicts := v_conflicts || jsonb_build_object('field','email','message','This Email Address already exists.');
    END IF;
  END IF;

  IF v_norm_mobile IS NOT NULL THEN
    SELECT count(*) INTO v_mobile_count FROM profiles p
     WHERE public.norm_mobile(p.mobile) = v_norm_mobile AND p.deleted_at IS NULL
       AND (p_exclude_user_id IS NULL OR p.user_id <> p_exclude_user_id);
    IF NOT COALESCE(v_pol.allow_duplicate_mobile,false) AND v_mobile_count >= 3 THEN
      v_conflicts := v_conflicts || jsonb_build_object('field','mobile','message','This Mobile Number already has the maximum of 3 Business IDs.');
    END IF;
  END IF;

  IF v_norm_pan IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_pan,false) THEN
    IF EXISTS (SELECT 1 FROM user_kyc k WHERE public.norm_alnum(k.pan_number) = v_norm_pan AND k.status <> 'rejected'
        AND (p_exclude_user_id IS NULL OR k.user_id <> p_exclude_user_id)) THEN
      v_conflicts := v_conflicts || jsonb_build_object('field','pan','message','This PAN Number is already registered.');
    END IF;
  END IF;

  IF v_norm_aad IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_aadhaar,false) THEN
    IF EXISTS (SELECT 1 FROM user_kyc k WHERE public.norm_alnum(k.aadhar_number) = v_norm_aad AND k.status <> 'rejected'
        AND (p_exclude_user_id IS NULL OR k.user_id <> p_exclude_user_id)) THEN
      v_conflicts := v_conflicts || jsonb_build_object('field','aadhaar','message','This Aadhaar Number is already registered.');
    END IF;
  END IF;

  RETURN jsonb_build_object('ok', jsonb_array_length(v_conflicts) = 0, 'conflicts', v_conflicts,
    'mobile_count', v_mobile_count, 'mobile_limit', 3);
END $function$;
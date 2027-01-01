DROP INDEX IF EXISTS public.user_kyc_pan_unique_active;
DROP INDEX IF EXISTS public.user_kyc_aadhar_unique_active;
CREATE INDEX IF NOT EXISTS user_kyc_pan_norm_idx ON public.user_kyc (public.norm_alnum(pan_number));
CREATE INDEX IF NOT EXISTS user_kyc_aadhar_norm_idx ON public.user_kyc (public.norm_alnum(aadhar_number));

CREATE OR REPLACE FUNCTION public.enforce_kyc_uniqueness()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_pol registration_policy%ROWTYPE;
  v_m text;
  v_cnt int;
  v_other int;
  v_pan text := public.norm_alnum(NEW.pan_number);
  v_aad text := public.norm_alnum(NEW.aadhar_number);
BEGIN
  IF NEW.status = 'rejected' THEN RETURN NEW; END IF;
  SELECT * INTO v_pol FROM registration_policy ORDER BY updated_at DESC LIMIT 1;
  -- Same person = IDs sharing one mobile number (max 3 IDs per mobile).
  SELECT public.norm_mobile(p.mobile) INTO v_m FROM profiles p
   WHERE p.user_id = NEW.user_id AND p.deleted_at IS NULL LIMIT 1;

  IF v_pan IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_pan,false) THEN
    PERFORM pg_advisory_xact_lock(hashtext('kyc_pan:' || v_pan));
    SELECT count(*),
           count(*) FILTER (WHERE v_m IS NULL OR NOT EXISTS (
             SELECT 1 FROM profiles p WHERE p.user_id = k.user_id AND p.deleted_at IS NULL
                AND public.norm_mobile(p.mobile) = v_m))
      INTO v_cnt, v_other
      FROM user_kyc k
     WHERE k.user_id <> NEW.user_id AND k.status <> 'rejected'
       AND public.norm_alnum(k.pan_number) = v_pan;
    IF v_other > 0 THEN
      RAISE EXCEPTION 'This PAN Number is already registered with another mobile number.' USING ERRCODE = 'unique_violation';
    ELSIF v_cnt >= 3 THEN
      RAISE EXCEPTION 'This PAN Number is already used on the maximum of 3 Business IDs.' USING ERRCODE = 'unique_violation';
    END IF;
  END IF;

  IF v_aad IS NOT NULL AND NOT COALESCE(v_pol.allow_duplicate_aadhaar,false) THEN
    PERFORM pg_advisory_xact_lock(hashtext('kyc_aadhaar:' || v_aad));
    SELECT count(*),
           count(*) FILTER (WHERE v_m IS NULL OR NOT EXISTS (
             SELECT 1 FROM profiles p WHERE p.user_id = k.user_id AND p.deleted_at IS NULL
                AND public.norm_mobile(p.mobile) = v_m))
      INTO v_cnt, v_other
      FROM user_kyc k
     WHERE k.user_id <> NEW.user_id AND k.status <> 'rejected'
       AND public.norm_alnum(k.aadhar_number) = v_aad;
    IF v_other > 0 THEN
      RAISE EXCEPTION 'This Aadhaar Number is already registered with another mobile number.' USING ERRCODE = 'unique_violation';
    ELSIF v_cnt >= 3 THEN
      RAISE EXCEPTION 'This Aadhaar Number is already used on the maximum of 3 Business IDs.' USING ERRCODE = 'unique_violation';
    END IF;
  END IF;
  RETURN NEW;
END $function$;
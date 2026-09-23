CREATE OR REPLACE FUNCTION public.complete_epin_member_registration(
  p_epin_id uuid,
  p_user_id uuid,
  p_caller_id uuid,
  p_sponsor_member_id uuid,
  p_package_id uuid,
  p_preferred_position text,
  p_full_name text,
  p_email text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_epin public.epins%ROWTYPE;
  v_package public.packages%ROWTYPE;
  v_sponsor public.mlm_members%ROWTYPE;
  v_center public.service_centers%ROWTYPE;
  v_is_center boolean := false;
  v_member_id uuid;
  v_member_code text;
  v_member_sponsor_id uuid;
  v_member_package text;
  v_epin_pv numeric;
  v_rows integer;
BEGIN
  IF p_epin_id IS NULL OR p_user_id IS NULL OR p_caller_id IS NULL OR
     p_sponsor_member_id IS NULL OR p_package_id IS NULL THEN
    RAISE EXCEPTION 'Registration data is incomplete';
  END IF;

  IF p_preferred_position IS NOT NULL AND p_preferred_position NOT IN ('left', 'right') THEN
    RAISE EXCEPTION 'Position must be left, right, or auto';
  END IF;

  SELECT * INTO v_epin FROM public.epins WHERE id = p_epin_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid E-PIN';
  END IF;
  IF v_epin.locked THEN
    RAISE EXCEPTION 'E-PIN is locked';
  END IF;
  IF v_epin.status NOT IN ('available', 'transferred') OR v_epin.used_by_user IS NOT NULL THEN
    RAISE EXCEPTION 'E-PIN is no longer available';
  END IF;

  SELECT * INTO v_center
  FROM public.service_centers
  WHERE user_id = p_caller_id AND status = 'active'
  LIMIT 1;
  v_is_center := FOUND;

  IF v_is_center THEN
    IF v_epin.assigned_to_center IS DISTINCT FROM v_center.id THEN
      RAISE EXCEPTION 'E-PIN is not assigned to your center';
    END IF;
  ELSIF v_epin.assigned_to_user IS DISTINCT FROM p_caller_id THEN
    RAISE EXCEPTION 'E-PIN is not assigned to your account';
  END IF;

  SELECT * INTO v_package
  FROM public.packages
  WHERE id = p_package_id AND active = true
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected package is not active';
  END IF;
  IF COALESCE(v_package.total_pv, 0) <= 0 THEN
    RAISE EXCEPTION 'Selected package has no active PV configuration';
  END IF;

  -- The E-PIN may only be spent on the package it was created for (when linked).
  IF v_epin.package_id IS NOT NULL AND v_epin.package_id IS DISTINCT FROM v_package.id THEN
    RAISE EXCEPTION 'Selected package does not match this E-PIN package';
  END IF;

  -- Package master is the source of truth for PV. A stale/absent snapshot on the
  -- E-PIN is adopted from the package instead of blocking registration.
  v_epin_pv := COALESCE(v_epin.package_pv, 0);
  IF v_epin_pv > 0 AND v_epin_pv <> v_package.total_pv THEN
    RAISE EXCEPTION 'Package PV mismatch: E-PIN has % PV but package has % PV',
      v_epin_pv, v_package.total_pv;
  END IF;

  SELECT * INTO v_sponsor
  FROM public.mlm_members
  WHERE id = p_sponsor_member_id AND status = 'active'
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sponsor not found or inactive';
  END IF;

  UPDATE public.profiles SET full_name = p_full_name WHERE user_id = p_user_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Member profile could not be initialized';
  END IF;

  v_member_id := public.auto_place_member(
    v_sponsor.id,
    p_user_id,
    v_package.id::text,
    p_preferred_position
  );
  IF v_member_id IS NULL THEN
    RAISE EXCEPTION 'Member placement did not return a member ID';
  END IF;

  UPDATE public.mlm_members
  SET status = 'active', registration_status = 'approved'
  WHERE id = v_member_id
  RETURNING member_code, sponsor_id, join_package
  INTO v_member_code, v_member_sponsor_id, v_member_package;

  IF v_member_code IS NULL OR v_member_sponsor_id IS DISTINCT FROM v_sponsor.id OR
     v_member_package IS DISTINCT FROM v_package.id::text THEN
    RAISE EXCEPTION 'Member placement verification failed';
  END IF;

  UPDATE public.epins
  SET status = 'used',
      used_by_user = p_user_id,
      used_at = now(),
      package_id = v_package.id,
      package_pv = v_package.total_pv,
      package_amount = COALESCE(NULLIF(v_epin.package_amount, 0),
                                NULLIF(v_package.invoice_amount, 0),
                                v_package.total_dp,
                                0)
  WHERE id = v_epin.id AND status IN ('available', 'transferred') AND used_by_user IS NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'E-PIN was used by another registration';
  END IF;

  IF v_is_center THEN
    PERFORM public.credit_service_center_commission(
      v_center.id,
      v_epin.id,
      p_user_id,
      p_full_name,
      v_member_code,
      v_package.name
    );
  END IF;

  INSERT INTO public.epin_transaction_log(
    epin_id, action, from_entity, to_entity, performed_by, notes
  ) VALUES (
    v_epin.id,
    'used',
    CASE WHEN v_is_center THEN 'Center: ' || v_center.name ELSE 'User: ' || p_caller_id::text END,
    'New User: ' || p_email,
    p_caller_id,
    'E-PIN ' || v_epin.pin_code || ' consumed to create user ' || p_full_name || ' (' || p_email || ')'
  );

  RETURN jsonb_build_object(
    'member_id', v_member_id,
    'member_code', v_member_code,
    'sponsor_id', v_sponsor.id,
    'sponsor_code', v_sponsor.member_code,
    'package_id', v_package.id,
    'package_name', v_package.name,
    'package_pv', v_package.total_pv,
    'package_amount', COALESCE(NULLIF(v_package.invoice_amount, 0), v_package.total_dp, v_epin.package_amount, 0),
    'epin_id', v_epin.id,
    'epin_status', 'used',
    'caller_kind', CASE WHEN v_is_center THEN 'center' ELSE 'user' END
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.complete_epin_member_registration(uuid,uuid,uuid,uuid,uuid,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_epin_member_registration(uuid,uuid,uuid,uuid,uuid,text,text,text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_epin_member_registration(uuid,uuid,uuid,uuid,uuid,text,text,text) TO service_role;
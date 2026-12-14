-- 1. Internal money/volume functions: backend only
REVOKE EXECUTE ON FUNCTION public.add_bv_to_tree(uuid,numeric) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.add_repurchase_pv_to_tree(uuid,numeric) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_repurchase_to_order(uuid,numeric) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credit_pv_to_tree(uuid,numeric,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credit_service_center_commission(uuid,uuid,uuid,text,text,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credit_direct_referral(uuid,text,uuid,text,numeric) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_place_member(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_affiliate_wallet(uuid,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_bv_to_tree(uuid,numeric), public.add_repurchase_pv_to_tree(uuid,numeric),
  public.apply_repurchase_to_order(uuid,numeric), public.credit_pv_to_tree(uuid,numeric,text),
  public.credit_service_center_commission(uuid,uuid,uuid,text,text,text),
  public.credit_direct_referral(uuid,text,uuid,text,numeric), public.auto_place_member(uuid,uuid,text) TO service_role;

-- 2. Admins cannot credit their own affiliate wallet
CREATE OR REPLACE FUNCTION public.admin_adjust_affiliate_wallet(p_user_id uuid, p_amount numeric, p_note text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_admin uuid := auth.uid(); v_bal numeric;
BEGIN
  IF NOT has_role(v_admin,'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF p_user_id = v_admin THEN RAISE EXCEPTION 'Admins cannot adjust their own wallet'; END IF;
  IF p_amount = 0 THEN RAISE EXCEPTION 'Amount cannot be zero'; END IF;
  PERFORM ensure_affiliate_wallet(p_user_id);
  IF p_amount > 0 THEN
    UPDATE affiliate_wallets SET balance=balance+p_amount, total_earned=total_earned+p_amount, updated_at=now() WHERE user_id=p_user_id;
    INSERT INTO affiliate_wallet_transactions(user_id, amount, direction, description, created_by)
      VALUES (p_user_id, p_amount, 'credit', COALESCE(p_note,'Admin credit'), v_admin);
  ELSE
    SELECT balance INTO v_bal FROM affiliate_wallets WHERE user_id=p_user_id FOR UPDATE;
    IF v_bal + p_amount < 0 THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
    UPDATE affiliate_wallets SET balance=balance+p_amount, updated_at=now() WHERE user_id=p_user_id;
    INSERT INTO affiliate_wallet_transactions(user_id, amount, direction, description, created_by)
      VALUES (p_user_id, ABS(p_amount), 'debit', COALESCE(p_note,'Admin debit'), v_admin);
  END IF;
  RETURN jsonb_build_object('success', true);
END; $function$;

-- 3. Non-admin member rows always start pending/inactive (no self-activation, no referral credit)
CREATE OR REPLACE FUNCTION public.force_pending_self_member()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.role() = 'service_role'
     OR public.has_role(auth.uid(),'admin'::app_role)
     OR public.has_role(auth.uid(),'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;
  NEW.status := 'inactive';
  NEW.registration_status := 'pending';
  RETURN NEW;
END; $function$;
DROP TRIGGER IF EXISTS aaa_force_pending_self_member ON public.mlm_members;
CREATE TRIGGER aaa_force_pending_self_member BEFORE INSERT ON public.mlm_members
  FOR EACH ROW EXECUTE FUNCTION public.force_pending_self_member();

-- 4. Service centers cannot unlock E-PINs
CREATE OR REPLACE FUNCTION public.restrict_epin_center_update()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF NEW.pin_code IS DISTINCT FROM OLD.pin_code
     OR NEW.assigned_to_center IS DISTINCT FROM OLD.assigned_to_center
     OR NEW.package_type IS DISTINCT FROM OLD.package_type
     OR NEW.package_amount IS DISTINCT FROM OLD.package_amount
     OR NEW.package_id IS DISTINCT FROM OLD.package_id
     OR NEW.package_pv IS DISTINCT FROM OLD.package_pv
     OR NEW.generated_by IS DISTINCT FROM OLD.generated_by
     OR NEW.batch_id IS DISTINCT FROM OLD.batch_id
     OR NEW.locked IS DISTINCT FROM OLD.locked THEN
    RAISE EXCEPTION 'Service centers cannot modify protected e-pin fields';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (OLD.status IN ('available','transferred') AND NEW.status = 'used') THEN
    RAISE EXCEPTION 'Service centers can only mark an assigned e-pin as used';
  END IF;
  RETURN NEW;
END; $function$;

-- 5. CRM data: admins only
DROP POLICY IF EXISTS "Staff+ can manage prospects" ON public.prospects;
CREATE POLICY "Admins manage prospects" ON public.prospects FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()),'admin'::app_role)) WITH CHECK (public.has_role((select auth.uid()),'admin'::app_role));
DROP POLICY IF EXISTS "Staff+ can manage meetings" ON public.meetings;
CREATE POLICY "Admins manage meetings" ON public.meetings FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()),'admin'::app_role)) WITH CHECK (public.has_role((select auth.uid()),'admin'::app_role));
DROP POLICY IF EXISTS "Staff+ can manage follow_ups" ON public.follow_ups;
CREATE POLICY "Admins manage follow_ups" ON public.follow_ups FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()),'admin'::app_role)) WITH CHECK (public.has_role((select auth.uid()),'admin'::app_role));
DROP POLICY IF EXISTS "Staff+ can manage managed_distributors" ON public.managed_distributors;
CREATE POLICY "Admins manage managed_distributors" ON public.managed_distributors FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()),'admin'::app_role)) WITH CHECK (public.has_role((select auth.uid()),'admin'::app_role));
DROP POLICY IF EXISTS "Staff+ can view leads" ON public.distributor_leads;
DROP POLICY IF EXISTS "Staff+ can update leads" ON public.distributor_leads;
CREATE POLICY "Admins view leads" ON public.distributor_leads FOR SELECT TO authenticated
  USING (public.has_role((select auth.uid()),'admin'::app_role));
CREATE POLICY "Admins update leads" ON public.distributor_leads FOR UPDATE TO authenticated
  USING (public.has_role((select auth.uid()),'admin'::app_role)) WITH CHECK (public.has_role((select auth.uid()),'admin'::app_role));

-- 6. 2FA settings only change through the verified backend flow
DROP POLICY IF EXISTS "Admins insert own 2FA" ON public.admin_2fa;
DROP POLICY IF EXISTS "Admins update own 2FA" ON public.admin_2fa;
DROP POLICY IF EXISTS "Users or admins delete 2FA" ON public.admin_2fa;
CREATE POLICY "Admins reset other admins 2FA" ON public.admin_2fa FOR DELETE TO authenticated
  USING (public.has_role((select auth.uid()),'admin'::app_role) AND user_id <> (select auth.uid()));

-- 7. Training material files: members and admins only
DROP POLICY IF EXISTS "Anyone can view training materials" ON storage.objects;
CREATE POLICY "Members view training materials" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'training-materials' AND (
    public.has_role((select auth.uid()),'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.mlm_members m WHERE m.user_id = (select auth.uid()))));

-- 8. Helper: is an email a registered account (backend only)
CREATE OR REPLACE FUNCTION public.is_registered_email(p_email text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = lower(trim(p_email))) $$;
REVOKE EXECUTE ON FUNCTION public.is_registered_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_registered_email(text) TO service_role;
CREATE OR REPLACE FUNCTION public.auto_place_member(p_sponsor_id uuid, p_user_id uuid, p_package text, p_preferred_position text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_parent_id uuid;
  v_position text;
  v_new_id uuid;
  v_queue uuid[];
  v_current uuid;
  v_left_child uuid;
  v_right_child uuid;
  v_package_pv numeric;
BEGIN
  -- Only admins or the backend may place another account. Self/fresh-signup
  -- placement is allowed but is recorded as pending until an admin approves.
  IF NOT (auth.role() = 'service_role'
          OR public.has_role(auth.uid(),'admin'::app_role)
          OR public.has_role(auth.uid(),'super_admin'::app_role)) THEN
    IF NOT (p_user_id = auth.uid()
            OR (auth.uid() IS NULL AND EXISTS (
                  SELECT 1 FROM auth.users u WHERE u.id = p_user_id
                    AND u.created_at > now() - interval '30 minutes'))) THEN
      RAISE EXCEPTION 'Not authorized to place this account';
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.mlm_members WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'User already has an MLM membership';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.mlm_members WHERE id = p_sponsor_id AND status = 'active') THEN
    RAISE EXCEPTION 'Sponsor not found or inactive';
  END IF;

  v_package_pv := public.get_package_pv(p_package);
  IF NOT public.package_pv_configured(p_package) THEN
    RAISE EXCEPTION 'Selected package has no active PV configuration';
  END IF;

  -- Preferred position first, then spillover below that selected side.
  IF p_preferred_position IN ('left','right') THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.mlm_members
      WHERE placement_parent_id = p_sponsor_id AND position = p_preferred_position
    ) THEN
      v_parent_id := p_sponsor_id;
      v_position := p_preferred_position;
    ELSE
      SELECT id INTO v_left_child
      FROM public.mlm_members
      WHERE placement_parent_id = p_sponsor_id AND position = p_preferred_position
      LIMIT 1;

      v_queue := ARRAY[v_left_child];
      WHILE array_length(v_queue, 1) > 0 LOOP
        v_current := v_queue[1];
        v_queue := v_queue[2:];

        SELECT id INTO v_left_child
        FROM public.mlm_members
        WHERE placement_parent_id = v_current AND position = 'left'
        LIMIT 1;
        IF NOT FOUND THEN
          v_parent_id := v_current;
          v_position := 'left';
          EXIT;
        END IF;

        SELECT id INTO v_right_child
        FROM public.mlm_members
        WHERE placement_parent_id = v_current AND position = 'right'
        LIMIT 1;
        IF NOT FOUND THEN
          v_parent_id := v_current;
          v_position := 'right';
          EXIT;
        END IF;

        v_queue := v_queue || v_left_child || v_right_child;
      END LOOP;
    END IF;
  END IF;

  -- Auto placement: first available spot under sponsor.
  IF v_parent_id IS NULL THEN
    v_queue := ARRAY[p_sponsor_id];
    WHILE array_length(v_queue, 1) > 0 LOOP
      v_current := v_queue[1];
      v_queue := v_queue[2:];

      SELECT id INTO v_left_child
      FROM public.mlm_members
      WHERE placement_parent_id = v_current AND position = 'left'
      LIMIT 1;
      IF NOT FOUND THEN
        v_parent_id := v_current;
        v_position := 'left';
        EXIT;
      END IF;

      SELECT id INTO v_right_child
      FROM public.mlm_members
      WHERE placement_parent_id = v_current AND position = 'right'
      LIMIT 1;
      IF NOT FOUND THEN
        v_parent_id := v_current;
        v_position := 'right';
        EXIT;
      END IF;

      v_queue := v_queue || v_left_child || v_right_child;
    END LOOP;
  END IF;

  IF v_parent_id IS NULL THEN
    RAISE EXCEPTION 'Could not find placement position';
  END IF;

  INSERT INTO public.mlm_members (
    user_id, sponsor_id, placement_parent_id, position, join_package, status, registration_status
  )
  VALUES (
    p_user_id, p_sponsor_id, v_parent_id, v_position, p_package, 'active', 'approved'
  )
  RETURNING id INTO v_new_id;

  -- Pure PV crediting is handled by mlm_members_pv_activation trigger.
  -- Legacy BV/member-count crediting is intentionally not run here.
  RETURN v_new_id;
END;
$function$;

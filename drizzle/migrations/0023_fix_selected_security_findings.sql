-- 1. Trashed accounts lose admin/staff powers, same as suspended ones
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
     AND (_role = 'user'::app_role OR NOT EXISTS (
           SELECT 1 FROM public.profiles
            WHERE user_id = _user_id
              AND (suspended_at IS NOT NULL OR deleted_at IS NOT NULL)));
$function$;

-- 2. Members cannot approve their own identity or payout details on first save
CREATE OR REPLACE FUNCTION public.prevent_verification_self_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF COALESCE(NEW.status, 'pending') NOT IN ('pending', 'not_submitted')
       OR NEW.reviewed_by IS NOT NULL
       OR NEW.reviewed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Only admins can set verification status or review fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.prevent_verification_self_insert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prevent_kyc_status_self_insert ON public.user_kyc;
CREATE TRIGGER trg_prevent_kyc_status_self_insert
  BEFORE INSERT ON public.user_kyc
  FOR EACH ROW EXECUTE FUNCTION public.prevent_verification_self_insert();

DROP TRIGGER IF EXISTS trg_prevent_bank_status_self_insert ON public.user_bank_details;
CREATE TRIGGER trg_prevent_bank_status_self_insert
  BEFORE INSERT ON public.user_bank_details
  FOR EACH ROW EXECUTE FUNCTION public.prevent_verification_self_insert();

-- 3. Commission and wallet routines
REVOKE EXECUTE ON FUNCTION public.process_binary_matching(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recalc_main_wallet(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_reset_business_volume(boolean, text) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.recalc_main_wallet(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_earned numeric := 0;
  v_withdrawn numeric := 0;
  v_balance numeric := 0;
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT COALESCE(SUM(amount),0) INTO v_earned
    FROM mlm_income WHERE user_id = p_user_id AND status = 'credited';

  SELECT COALESCE((SELECT SUM(amount) FROM withdrawal_requests
                    WHERE user_id = p_user_id
                      AND wallet_deducted = true AND wallet_released = false),0)
       + COALESCE((SELECT SUM(amount) FROM payout_requests
                    WHERE user_id = p_user_id AND status IN ('paid','processing')),0)
    INTO v_withdrawn;

  v_balance := GREATEST(v_earned - v_withdrawn, 0);

  INSERT INTO wallets(user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
  UPDATE wallets SET total_earned = v_earned, total_withdrawn = v_withdrawn,
    balance = v_balance, updated_at = now()
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object('user_id',p_user_id,'total_earned',v_earned,
    'total_withdrawn',v_withdrawn,'balance',v_balance);
END $function$;

-- 4. Business reset needs a password typed in the last 5 minutes (checked on the backend)
CREATE OR REPLACE FUNCTION public.recent_password_sign_in(p_window interval DEFAULT interval '5 minutes')
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM jsonb_array_elements(
             CASE WHEN jsonb_typeof(auth.jwt() -> 'amr') = 'array' THEN auth.jwt() -> 'amr' ELSE '[]'::jsonb END) e
     WHERE e ->> 'method' = 'password'
       AND (e ->> 'timestamp') ~ '^[0-9]+$'
       AND to_timestamp((e ->> 'timestamp')::bigint) > now() - p_window
  );
$function$;
REVOKE EXECUTE ON FUNCTION public.recent_password_sign_in(interval) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recent_password_sign_in(interval) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_business_reset()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.recent_password_sign_in() THEN
    RAISE EXCEPTION 'Password confirmation required: enter your admin password again to run a business reset';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.guard_business_reset() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_business_reset ON public.business_reset_backups;
CREATE TRIGGER trg_guard_business_reset
  BEFORE INSERT ON public.business_reset_backups
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_reset();

-- 5. Inactive members lose member-only reads
DROP POLICY IF EXISTS "Members and admins view announcements" ON public.announcements;
CREATE POLICY "Members and admins view announcements" ON public.announcements
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::app_role))
      OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
      OR EXISTS (SELECT 1 FROM public.mlm_members m
                  WHERE m.user_id = (select auth.uid()) AND m.status = 'active'));

DROP POLICY IF EXISTS "Members and admins view quizzes" ON public.quizzes;
CREATE POLICY "Members and admins view quizzes" ON public.quizzes
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::app_role))
      OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
      OR EXISTS (SELECT 1 FROM public.mlm_members m
                  WHERE m.user_id = (select auth.uid()) AND m.status = 'active'));

DROP POLICY IF EXISTS "Members and admins read statement settings" ON public.statement_settings;
CREATE POLICY "Members and admins read statement settings" ON public.statement_settings
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::app_role))
      OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
      OR EXISTS (SELECT 1 FROM public.mlm_members m
                  WHERE m.user_id = (select auth.uid()) AND m.status = 'active'));

DROP POLICY IF EXISTS "Members view training materials" ON storage.objects;
CREATE POLICY "Members view training materials" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'training-materials'
     AND ((select public.has_role((select auth.uid()), 'admin'::app_role))
       OR EXISTS (SELECT 1 FROM public.mlm_members m
                   WHERE m.user_id = (select auth.uid()) AND m.status = 'active')));

DROP POLICY IF EXISTS "Members view training videos" ON storage.objects;
CREATE POLICY "Members view training videos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'training-videos'
     AND ((select public.has_role((select auth.uid()), 'admin'::app_role))
       OR EXISTS (SELECT 1 FROM public.mlm_members m
                   WHERE m.user_id = (select auth.uid()) AND m.status = 'active')));

-- 6. Downline list: active members only (also fixes the ambiguous "status" error)
CREATE OR REPLACE FUNCTION public.get_downlines(p_member_id uuid DEFAULT NULL::uuid, p_side text DEFAULT 'left'::text, p_year integer DEFAULT NULL::integer, p_week integer DEFAULT NULL::integer, p_search text DEFAULT NULL::text, p_package text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_kyc text DEFAULT NULL::text, p_referrer text DEFAULT NULL::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_limit integer DEFAULT 25, p_offset integer DEFAULT 0)
 RETURNS TABLE(total bigint, member_code text, full_name text, mobile text, placement text, referrer_code text, referrer_name text, package text, pv numeric, joined_at timestamp with time zone, status text, kyc_status text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_root uuid; v_side text := lower(coalesce(p_side,'left'));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_member_id IS NOT NULL AND (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    v_root := p_member_id;
  ELSE
    SELECT mm.id INTO v_root
      FROM mlm_members mm
     WHERE mm.user_id = auth.uid()
       AND mm.status = 'active'
       AND NOT EXISTS (SELECT 1 FROM profiles pp
                        WHERE pp.user_id = mm.user_id
                          AND (pp.suspended_at IS NOT NULL OR pp.deleted_at IS NOT NULL))
     LIMIT 1;
  END IF;
  IF v_root IS NULL THEN RETURN; END IF;
  IF p_limit > 100 THEN p_limit := 100; END IF;
  RETURN QUERY
  WITH RECURSIVE t AS (
    SELECT m.id FROM mlm_members m WHERE m.placement_parent_id = v_root AND m.position = v_side
    UNION ALL
    SELECT m.id FROM mlm_members m JOIN t ON m.placement_parent_id = t.id
  ), rows AS (
    SELECT m.member_code AS mcode, p.full_name AS fname, p.mobile AS mob, m.position AS pos,
      sm.member_code AS rcode, sp.full_name AS rname, m.join_package AS pkg,
      get_package_pv(m.join_package) AS ppv, m.created_at AS joined, m.status AS mstatus,
      coalesce(k.kstatus,'not_submitted') AS kyc
    FROM t JOIN mlm_members m ON m.id = t.id
    LEFT JOIN profiles p ON p.user_id = m.user_id
    LEFT JOIN mlm_members sm ON sm.id = m.sponsor_id
    LEFT JOIN profiles sp ON sp.user_id = sm.user_id
    LEFT JOIN LATERAL (SELECT uk.status AS kstatus FROM user_kyc uk WHERE uk.user_id = m.user_id ORDER BY uk.created_at DESC LIMIT 1) k ON true
    WHERE (p_year IS NULL OR extract(isoyear FROM m.created_at AT TIME ZONE 'Asia/Kolkata') = p_year)
      AND (p_week IS NULL OR extract(week FROM m.created_at AT TIME ZONE 'Asia/Kolkata') = p_week)
      AND (p_search IS NULL OR p_search = '' OR m.member_code ILIKE '%'||p_search||'%' OR p.full_name ILIKE '%'||p_search||'%' OR p.mobile ILIKE '%'||p_search||'%')
      AND (p_package IS NULL OR p_package = '' OR m.join_package ILIKE p_package)
      AND (p_status IS NULL OR p_status = '' OR m.status = p_status)
      AND (p_kyc IS NULL OR p_kyc = '' OR coalesce(k.kstatus,'not_submitted') = p_kyc)
      AND (p_referrer IS NULL OR p_referrer = '' OR sm.member_code ILIKE '%'||p_referrer||'%')
      AND (p_from IS NULL OR m.created_at::date >= p_from)
      AND (p_to IS NULL OR m.created_at::date <= p_to)
  )
  SELECT count(*) OVER (), r.mcode, r.fname, r.mob, r.pos, r.rcode, r.rname,
    r.pkg, r.ppv, r.joined, r.mstatus, r.kyc
  FROM rows r ORDER BY r.joined DESC LIMIT p_limit OFFSET p_offset;
END $function$;

-- 7. Leads: suspended or trashed assignees lose access; only admins change scores
DROP POLICY IF EXISTS "Assignees can view their leads" ON public.crm_leads;
CREATE POLICY "Assignees can view their leads" ON public.crm_leads
  FOR SELECT TO authenticated
  USING (assigned_to = (select auth.uid())
     AND NOT EXISTS (SELECT 1 FROM public.profiles p
                      WHERE p.user_id = (select auth.uid())
                        AND (p.suspended_at IS NOT NULL OR p.deleted_at IS NOT NULL)));

DROP POLICY IF EXISTS "Assignees can update their leads" ON public.crm_leads;
CREATE POLICY "Assignees can update their leads" ON public.crm_leads
  FOR UPDATE TO authenticated
  USING (assigned_to = (select auth.uid())
     AND NOT EXISTS (SELECT 1 FROM public.profiles p
                      WHERE p.user_id = (select auth.uid())
                        AND (p.suspended_at IS NOT NULL OR p.deleted_at IS NOT NULL)))
  WITH CHECK (assigned_to = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.guard_crm_lead_score()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.score IS DISTINCT FROM OLD.score
     AND auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only admins can change a lead score';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.guard_crm_lead_score() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_crm_lead_score ON public.crm_leads;
CREATE TRIGGER trg_guard_crm_lead_score
  BEFORE UPDATE ON public.crm_leads
  FOR EACH ROW EXECUTE FUNCTION public.guard_crm_lead_score();

-- 8. Referral reward limits + audit of every change
CREATE OR REPLACE FUNCTION public.guard_direct_referral_reward()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_mode text;
  v_value numeric;
BEGIN
  IF TG_TABLE_NAME = 'direct_referral_settings' THEN
    v_mode := NEW.global_mode; v_value := NEW.global_value;
  ELSE
    v_mode := NEW.mode; v_value := NEW.value;
  END IF;

  IF v_mode IS NULL OR v_mode NOT IN ('flat','percent') THEN
    RAISE EXCEPTION 'Referral reward type must be flat or percent';
  END IF;
  IF v_value IS NULL OR v_value < 0 THEN
    RAISE EXCEPTION 'Referral reward cannot be negative';
  END IF;
  IF v_mode = 'percent' AND v_value > 100 THEN
    RAISE EXCEPTION 'Referral reward percent cannot exceed 100';
  END IF;
  IF v_mode = 'flat' AND v_value > 9999 THEN
    RAISE EXCEPTION 'Flat referral reward cannot exceed 9999';
  END IF;

  IF auth.uid() IS NOT NULL THEN
    INSERT INTO admin_activity_logs(admin_id, action, details)
    VALUES (auth.uid(), 'direct_referral_reward_changed',
            jsonb_build_object('table', TG_TABLE_NAME, 'operation', TG_OP,
                               'old', CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) END,
                               'new', to_jsonb(NEW)));
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.guard_direct_referral_reward() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_direct_referral_settings ON public.direct_referral_settings;
CREATE TRIGGER trg_guard_direct_referral_settings
  BEFORE INSERT OR UPDATE ON public.direct_referral_settings
  FOR EACH ROW EXECUTE FUNCTION public.guard_direct_referral_reward();

DROP TRIGGER IF EXISTS trg_guard_direct_referral_overrides ON public.direct_referral_package_overrides;
CREATE TRIGGER trg_guard_direct_referral_overrides
  BEFORE INSERT OR UPDATE ON public.direct_referral_package_overrides
  FOR EACH ROW EXECUTE FUNCTION public.guard_direct_referral_reward();

-- 9. Duplicate check: PAN/Aadhaar lookups only for admins and the backend
CREATE OR REPLACE FUNCTION public.check_registration_duplicates(p_email text DEFAULT NULL::text, p_mobile text DEFAULT NULL::text, p_pan text DEFAULT NULL::text, p_aadhaar text DEFAULT NULL::text, p_exclude_user_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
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
  -- Signed-in non-admin callers may only pre-check an email and mobile number.
  IF auth.uid() IS NOT NULL
     AND NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    v_norm_pan := NULL;
    v_norm_aad := NULL;
    p_exclude_user_id := NULL;
  END IF;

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
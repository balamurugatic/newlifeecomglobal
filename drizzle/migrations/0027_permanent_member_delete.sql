CREATE OR REPLACE FUNCTION public.member_delete_tables()
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT ARRAY[
    'admin_2fa','affiliate_wallet_transactions','affiliate_wallets','binary_pv_history',
    'direct_seller_onboarding','direct_wallet_transactions','direct_wallets','fraud_flags',
    'grievance_tickets','mlm_income','mlm_matching_income_logs','mlm_package_purchases',
    'mlm_position_history','notification_events','orders','pair_match_records','payout_logs',
    'wallet_ledger','withdrawal_requests','payout_requests','popup_analytics','quiz_results',
    'repurchase_matching_income_logs','repurchase_wallet_transactions','repurchase_wallets',
    'star_bonus_status','user_bank_details','user_documents','user_kyc','user_login_logs',
    'user_orders','user_settings','video_progress','wallets','webinar_registrations',
    'weekly_rank_results','weekly_report_snapshots'
  ]::text[];
$$;

CREATE OR REPLACE FUNCTION public.member_delete_check(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ids uuid[];
  v_code text; v_status text; v_joined timestamptz; v_sponsor uuid;
  v_name text; v_mobile text; v_has_profile boolean;
  v_sponsor_code text;
  v_blockers text[] := ARRAY[]::text[];
  v_related jsonb := '{}'::jsonb;
  v_n bigint; v_amt numeric; v_t text;
BEGIN
  SELECT array_agg(id), min(member_code), min(status), min(created_at), (array_agg(sponsor_id))[1]
    INTO v_ids, v_code, v_status, v_joined, v_sponsor
    FROM mlm_members WHERE user_id = p_user_id;
  v_ids := COALESCE(v_ids, ARRAY[]::uuid[]);
  SELECT full_name, mobile, true INTO v_name, v_mobile, v_has_profile FROM profiles WHERE user_id = p_user_id;
  IF v_sponsor IS NOT NULL THEN
    SELECT member_code INTO v_sponsor_code FROM mlm_members WHERE id = v_sponsor;
  END IF;

  IF cardinality(v_ids) = 0 AND NOT COALESCE(v_has_profile, false) THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT count(*) INTO v_n FROM mlm_members WHERE sponsor_id = ANY(v_ids) AND user_id <> p_user_id;
  IF v_n > 0 THEN v_blockers := v_blockers || format('%s member(s) are sponsored by this ID', v_n); END IF;

  SELECT count(*) INTO v_n FROM mlm_members WHERE placement_parent_id = ANY(v_ids) AND user_id <> p_user_id;
  IF v_n > 0 THEN v_blockers := v_blockers || format('%s member(s) are placed directly under this ID in the team tree', v_n); END IF;

  IF EXISTS (SELECT 1 FROM user_roles WHERE user_id = p_user_id AND role::text IN ('admin','super_admin','staff')) THEN
    v_blockers := v_blockers || 'This account has admin or staff access'::text;
  END IF;

  IF EXISTS (SELECT 1 FROM service_centers WHERE user_id = p_user_id) THEN
    v_blockers := v_blockers || 'This account runs a service center'::text;
  END IF;

  SELECT count(*) INTO v_n FROM epins WHERE assigned_to_user = p_user_id AND status <> 'used';
  IF v_n > 0 THEN v_blockers := v_blockers || format('This ID still holds %s unused E-PIN(s)', v_n); END IF;

  SELECT COALESCE(sum(balance),0) INTO v_amt FROM wallets WHERE user_id = p_user_id;
  IF v_amt > 0 THEN v_blockers := v_blockers || format('Main wallet still has a balance of Rs. %s', v_amt); END IF;
  SELECT COALESCE(sum(balance),0) INTO v_amt FROM repurchase_wallets WHERE user_id = p_user_id;
  IF v_amt > 0 THEN v_blockers := v_blockers || format('Repurchase wallet still has a balance of Rs. %s', v_amt); END IF;

  SELECT COALESCE(sum(total_earned),0) INTO v_amt FROM wallets WHERE user_id = p_user_id;
  SELECT count(*) INTO v_n FROM mlm_income WHERE user_id = p_user_id;
  IF v_amt > 0 OR v_n > 0 THEN
    v_blockers := v_blockers || 'This ID has earned income; its commission and tax records must be kept'::text;
  END IF;

  SELECT (SELECT count(*) FROM withdrawal_requests WHERE user_id = p_user_id)
       + (SELECT count(*) FROM payout_requests WHERE user_id = p_user_id) INTO v_n;
  IF v_n > 0 THEN v_blockers := v_blockers || format('This ID has %s withdrawal or payout record(s)', v_n); END IF;

  SELECT (SELECT count(*) FROM orders WHERE user_id = p_user_id)
       + (SELECT count(*) FROM user_orders WHERE user_id = p_user_id) INTO v_n;
  IF v_n > 0 THEN v_blockers := v_blockers || format('This ID has %s shop order(s)', v_n); END IF;

  FOREACH v_t IN ARRAY public.member_delete_tables() LOOP
    IF to_regclass('public.' || quote_ident(v_t)) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = $1', v_t) INTO v_n USING p_user_id;
      IF v_n > 0 THEN v_related := v_related || jsonb_build_object(v_t, v_n); END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'found', true,
    'user_id', p_user_id,
    'member_code', v_code,
    'full_name', v_name,
    'mobile', v_mobile,
    'status', v_status,
    'joined_at', v_joined,
    'sponsor_code', v_sponsor_code,
    'blockers', to_jsonb(v_blockers),
    'related', v_related,
    'kept_upline_pv_entries', (SELECT count(*) FROM binary_pv_history WHERE source_user_id = p_user_id AND user_id <> p_user_id),
    'registration_epins', (SELECT count(*) FROM epins WHERE used_by_user = p_user_id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.purge_member_records(p_user_id uuid, p_admin_id uuid, p_confirm text, p_reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_check jsonb; v_expected text; v_removed jsonb := '{}'::jsonb; v_n bigint; v_t text;
BEGIN
  IF p_user_id IS NULL OR p_admin_id IS NULL THEN RAISE EXCEPTION 'Member and admin are required'; END IF;
  IF p_user_id = p_admin_id THEN RAISE EXCEPTION 'You cannot delete your own account'; END IF;
  IF NOT (public.has_role(p_admin_id, 'admin'::app_role) OR public.has_role(p_admin_id, 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  PERFORM 1 FROM mlm_members WHERE user_id = p_user_id FOR UPDATE;
  v_check := public.member_delete_check(p_user_id);
  IF NOT COALESCE((v_check->>'found')::boolean, false) THEN RAISE EXCEPTION 'Member not found'; END IF;
  IF jsonb_array_length(v_check->'blockers') > 0 THEN
    RAISE EXCEPTION 'This Member ID cannot be deleted: %',
      (SELECT string_agg(b, '; ') FROM jsonb_array_elements_text(v_check->'blockers') b);
  END IF;

  v_expected := COALESCE(v_check->>'member_code', 'DELETE');
  IF upper(regexp_replace(COALESCE(p_confirm,''), '\s', '', 'g')) <> upper(v_expected) THEN
    RAISE EXCEPTION 'The typed Member ID does not match';
  END IF;

  FOREACH v_t IN ARRAY public.member_delete_tables() LOOP
    IF to_regclass('public.' || quote_ident(v_t)) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I WHERE user_id = $1', v_t) USING p_user_id;
      GET DIAGNOSTICS v_n = ROW_COUNT;
      IF v_n > 0 THEN v_removed := v_removed || jsonb_build_object(v_t, v_n); END IF;
    END IF;
  END LOOP;

  DELETE FROM mlm_members WHERE user_id = p_user_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_removed := v_removed || jsonb_build_object('mlm_members', v_n);
  DELETE FROM user_roles WHERE user_id = p_user_id;
  DELETE FROM profiles WHERE user_id = p_user_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_removed := v_removed || jsonb_build_object('profiles', v_n);

  INSERT INTO admin_activity_logs (admin_id, target_user_id, action, details)
  VALUES (p_admin_id, p_user_id, 'permanent_delete_member', jsonb_build_object(
    'member_code', v_check->>'member_code',
    'full_name', v_check->>'full_name',
    'mobile', v_check->>'mobile',
    'status', v_check->>'status',
    'sponsor_code', v_check->>'sponsor_code',
    'reason', NULLIF(btrim(COALESCE(p_reason,'')), ''),
    'removed', v_removed,
    'restorable', false));

  RETURN jsonb_build_object('ok', true, 'member_code', v_check->>'member_code', 'removed', v_removed);
END;
$$;

REVOKE ALL ON FUNCTION public.member_delete_tables() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.member_delete_check(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_member_records(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_delete_tables() TO service_role;
GRANT EXECUTE ON FUNCTION public.member_delete_check(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_member_records(uuid, uuid, text, text) TO service_role;
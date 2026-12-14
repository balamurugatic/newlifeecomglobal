CREATE OR REPLACE FUNCTION public.get_team_business_summary(p_member_id uuid, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result jsonb;
  v_left jsonb;
  v_right jsonb;
BEGIN
  IF NOT (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role) OR EXISTS (SELECT 1 FROM mlm_members WHERE id = p_member_id AND user_id = auth.uid())) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  WITH RECURSIVE left_tree AS (
    SELECT id, user_id FROM mlm_members WHERE placement_parent_id = p_member_id AND position = 'left'
    UNION ALL
    SELECT m.id, m.user_id FROM mlm_members m JOIN left_tree lt ON m.placement_parent_id = lt.id
  ),
  joinings AS (
    SELECT COUNT(*) AS new_joinings
    FROM mlm_members m
    WHERE m.id IN (SELECT id FROM left_tree)
      AND m.created_at >= p_start AND m.created_at < p_end
  ),
  ord AS (
    SELECT
      COUNT(*) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)) AS product_orders,
      COUNT(*) FILTER (WHERE COALESCE(o.is_repurchase,false))     AS repurchase_orders,
      COALESCE(SUM(o.total) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)), 0) AS product_turnover,
      COALESCE(SUM(o.total) FILTER (WHERE COALESCE(o.is_repurchase,false)), 0)     AS repurchase_turnover,
      COALESCE(SUM(o.total_pv) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)), 0) AS product_pv,
      COALESCE(SUM(o.total_pv) FILTER (WHERE COALESCE(o.is_repurchase,false)), 0)     AS repurchase_pv
    FROM orders o
    WHERE o.payment_status = 'paid'
      AND o.user_id IN (SELECT user_id FROM left_tree WHERE user_id IS NOT NULL)
      AND o.created_at >= p_start AND o.created_at < p_end
  )
  SELECT jsonb_build_object(
    'team_size', (SELECT COUNT(*) FROM left_tree),
    'new_joinings', (SELECT new_joinings FROM joinings),
    'product_orders', ord.product_orders,
    'product_turnover', ord.product_turnover,
    'product_pv', ord.product_pv,
    'repurchase_orders', ord.repurchase_orders,
    'repurchase_turnover', ord.repurchase_turnover,
    'repurchase_pv', ord.repurchase_pv,
    'total_turnover', ord.product_turnover + ord.repurchase_turnover,
    'total_pv', ord.product_pv + ord.repurchase_pv
  ) INTO v_left FROM ord;

  WITH RECURSIVE right_tree AS (
    SELECT id, user_id FROM mlm_members WHERE placement_parent_id = p_member_id AND position = 'right'
    UNION ALL
    SELECT m.id, m.user_id FROM mlm_members m JOIN right_tree rt ON m.placement_parent_id = rt.id
  ),
  joinings AS (
    SELECT COUNT(*) AS new_joinings
    FROM mlm_members m
    WHERE m.id IN (SELECT id FROM right_tree)
      AND m.created_at >= p_start AND m.created_at < p_end
  ),
  ord AS (
    SELECT
      COUNT(*) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)) AS product_orders,
      COUNT(*) FILTER (WHERE COALESCE(o.is_repurchase,false))     AS repurchase_orders,
      COALESCE(SUM(o.total) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)), 0) AS product_turnover,
      COALESCE(SUM(o.total) FILTER (WHERE COALESCE(o.is_repurchase,false)), 0)     AS repurchase_turnover,
      COALESCE(SUM(o.total_pv) FILTER (WHERE NOT COALESCE(o.is_repurchase,false)), 0) AS product_pv,
      COALESCE(SUM(o.total_pv) FILTER (WHERE COALESCE(o.is_repurchase,false)), 0)     AS repurchase_pv
    FROM orders o
    WHERE o.payment_status = 'paid'
      AND o.user_id IN (SELECT user_id FROM right_tree WHERE user_id IS NOT NULL)
      AND o.created_at >= p_start AND o.created_at < p_end
  )
  SELECT jsonb_build_object(
    'team_size', (SELECT COUNT(*) FROM right_tree),
    'new_joinings', (SELECT new_joinings FROM joinings),
    'product_orders', ord.product_orders,
    'product_turnover', ord.product_turnover,
    'product_pv', ord.product_pv,
    'repurchase_orders', ord.repurchase_orders,
    'repurchase_turnover', ord.repurchase_turnover,
    'repurchase_pv', ord.repurchase_pv,
    'total_turnover', ord.product_turnover + ord.repurchase_turnover,
    'total_pv', ord.product_pv + ord.repurchase_pv
  ) INTO v_right FROM ord;

  v_result := jsonb_build_object(
    'left', v_left,
    'right', v_right,
    'totals', jsonb_build_object(
      'team_size', (v_left->>'team_size')::int + (v_right->>'team_size')::int,
      'new_joinings', (v_left->>'new_joinings')::int + (v_right->>'new_joinings')::int,
      'turnover', (v_left->>'total_turnover')::numeric + (v_right->>'total_turnover')::numeric,
      'pv', (v_left->>'total_pv')::numeric + (v_right->>'total_pv')::numeric,
      'repurchase_turnover', (v_left->>'repurchase_turnover')::numeric + (v_right->>'repurchase_turnover')::numeric,
      'repurchase_pv', (v_left->>'repurchase_pv')::numeric + (v_right->>'repurchase_pv')::numeric
    )
  );
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_weekly_team_joinings(p_member_id uuid, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_left jsonb;
  v_right jsonb;
  v_left_total numeric := 0;
  v_right_total numeric := 0;
  v_left_pv numeric := 0;
  v_right_pv numeric := 0;
  v_left_count int := 0;
  v_right_count int := 0;
BEGIN
  IF NOT (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role) OR EXISTS (SELECT 1 FROM mlm_members WHERE id = p_member_id AND user_id = auth.uid())) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  WITH RECURSIVE left_tree AS (
    SELECT m.* FROM mlm_members m WHERE m.placement_parent_id = p_member_id AND m.position = 'left'
    UNION ALL
    SELECT m.* FROM mlm_members m JOIN left_tree lt ON m.placement_parent_id = lt.id
  ),
  filtered AS (
    SELECT lt.*, p.full_name, sp.member_code AS sponsor_code,
      COALESCE(pk.amount, 0) AS pkg_amount, COALESCE(pk.pv, 0) AS pkg_pv, pk.name AS pkg_name
    FROM left_tree lt
    LEFT JOIN profiles p ON p.user_id = lt.user_id
    LEFT JOIN mlm_members sp ON sp.id = lt.sponsor_id
    LEFT JOIN mlm_packages pk ON pk.amount = NULLIF(lt.join_package,'')::numeric
    WHERE lt.created_at >= p_start AND lt.created_at < p_end
  )
  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'member_code', member_code, 'name', full_name, 'sponsor_code', sponsor_code,
      'joined_at', created_at, 'package_name', pkg_name, 'package_amount', pkg_amount,
      'pv', pkg_pv, 'status', status
    ) ORDER BY created_at), '[]'::jsonb),
    COALESCE(SUM(pkg_amount), 0), COALESCE(SUM(pkg_pv), 0), COUNT(*)
  INTO v_left, v_left_total, v_left_pv, v_left_count FROM filtered;

  WITH RECURSIVE right_tree AS (
    SELECT m.* FROM mlm_members m WHERE m.placement_parent_id = p_member_id AND m.position = 'right'
    UNION ALL
    SELECT m.* FROM mlm_members m JOIN right_tree rt ON m.placement_parent_id = rt.id
  ),
  filtered AS (
    SELECT rt.*, p.full_name, sp.member_code AS sponsor_code,
      COALESCE(pk.amount, 0) AS pkg_amount, COALESCE(pk.pv, 0) AS pkg_pv, pk.name AS pkg_name
    FROM right_tree rt
    LEFT JOIN profiles p ON p.user_id = rt.user_id
    LEFT JOIN mlm_members sp ON sp.id = rt.sponsor_id
    LEFT JOIN mlm_packages pk ON pk.amount = NULLIF(rt.join_package,'')::numeric
    WHERE rt.created_at >= p_start AND rt.created_at < p_end
  )
  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'member_code', member_code, 'name', full_name, 'sponsor_code', sponsor_code,
      'joined_at', created_at, 'package_name', pkg_name, 'package_amount', pkg_amount,
      'pv', pkg_pv, 'status', status
    ) ORDER BY created_at), '[]'::jsonb),
    COALESCE(SUM(pkg_amount), 0), COALESCE(SUM(pkg_pv), 0), COUNT(*)
  INTO v_right, v_right_total, v_right_pv, v_right_count FROM filtered;

  RETURN jsonb_build_object(
    'left', jsonb_build_object('members', v_left, 'count', v_left_count, 'total_amount', v_left_total, 'total_pv', v_left_pv),
    'right', jsonb_build_object('members', v_right, 'count', v_right_count, 'total_amount', v_right_total, 'total_pv', v_right_pv),
    'total_new_joinings', v_left_count + v_right_count
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_income_summary(p_user_id uuid, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'total', COALESCE(SUM(amount), 0),
    'by_type', COALESCE(jsonb_object_agg(type, amt) FILTER (WHERE type IS NOT NULL), '{}'::jsonb)
  )
  FROM (
    SELECT type, SUM(amount) AS amt
    FROM mlm_income
    WHERE user_id = p_user_id AND (p_user_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
      AND created_at >= p_start AND created_at < p_end
    GROUP BY type
  ) t
  CROSS JOIN (
    SELECT SUM(amount) AS amount FROM mlm_income
    WHERE user_id = p_user_id AND (p_user_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role)) AND created_at >= p_start AND created_at < p_end
  ) s;
$function$;

CREATE OR REPLACE FUNCTION public.admin_adjust_pv(p_user_id uuid, p_pv numeric, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE m mlm_members%ROWTYPE;
BEGIN
  IF NOT has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT * INTO m FROM mlm_members WHERE user_id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member not found'; END IF;
  IF p_user_id = auth.uid() OR EXISTS (
    WITH RECURSIVE up AS (
      SELECT placement_parent_id AS pid, 1 AS d FROM mlm_members WHERE id = m.id
      UNION ALL
      SELECT mm.placement_parent_id, up.d+1 FROM mlm_members mm JOIN up ON mm.id = up.pid WHERE up.d < 10000
    ) SELECT 1 FROM up JOIN mlm_members a ON a.id = up.pid WHERE a.user_id = auth.uid()
  ) THEN RAISE EXCEPTION 'Admins cannot adjust PV in their own team'; END IF;
  RETURN credit_pv_to_tree(m.id, p_pv, COALESCE(p_note,'admin_adjustment'));
END $function$;

CREATE OR REPLACE FUNCTION public.admin_reset_business_volume(p_reset_orders boolean DEFAULT false, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_admin uuid := auth.uid();
  v_admin_name text;
  v_admin_code text;
  v_backup_id uuid;
  v_snapshot jsonb;
  v_log_id uuid;
  v_counts jsonb;
  v_members int; v_wallets int; v_income int; v_matching int;
  v_err_msg text;
  v_err_detail text;
  v_err_context text;
BEGIN
  IF v_admin IS NULL OR NOT has_role(v_admin,'admin'::app_role) OR NOT public.admin_2fa_satisfied() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT full_name INTO v_admin_name FROM profiles WHERE user_id = v_admin;
  SELECT member_code INTO v_admin_code FROM mlm_members WHERE user_id = v_admin;

  SELECT jsonb_build_object(
    'taken_at', now(),
    'mlm_members',                     COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM mlm_members t), '[]'::jsonb),
    'wallets',                         COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM wallets t), '[]'::jsonb),
    'direct_wallets',                  COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM direct_wallets t), '[]'::jsonb),
    'repurchase_wallets',              COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM repurchase_wallets t), '[]'::jsonb),
    'affiliate_wallets',               COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM affiliate_wallets t), '[]'::jsonb),
    'mlm_income',                      COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM mlm_income t), '[]'::jsonb),
    'mlm_matching_income_logs',        COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM mlm_matching_income_logs t), '[]'::jsonb),
    'repurchase_matching_income_logs', COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM repurchase_matching_income_logs t), '[]'::jsonb)
  ) INTO v_snapshot;

  INSERT INTO business_reset_backups(created_by, snapshot, notes)
    VALUES (v_admin, v_snapshot, p_notes) RETURNING id INTO v_backup_id;

  SELECT COUNT(*) INTO v_members  FROM mlm_members;
  SELECT COUNT(*) INTO v_wallets  FROM wallets;
  SELECT COUNT(*) INTO v_income   FROM mlm_income;
  SELECT COUNT(*) INTO v_matching FROM mlm_matching_income_logs;

  -- Wipe income / matching / commission history.
  -- Explicit WHERE clauses satisfy safe-update guards while still removing every row.
  DELETE FROM mlm_matching_income_logs        WHERE id IS NOT NULL;
  DELETE FROM repurchase_matching_income_logs WHERE id IS NOT NULL;
  DELETE FROM mlm_income                      WHERE id IS NOT NULL;
  DELETE FROM direct_wallet_transactions      WHERE id IS NOT NULL;
  DELETE FROM repurchase_wallet_transactions  WHERE id IS NOT NULL;
  DELETE FROM affiliate_wallet_transactions   WHERE id IS NOT NULL;

  -- Reset wallets to zero (keep rows / user links)
  UPDATE wallets            SET balance = 0, total_earned = 0, total_withdrawn   = 0, updated_at = now() WHERE id IS NOT NULL;
  UPDATE direct_wallets     SET balance = 0, total_earned = 0, total_transferred = 0, updated_at = now() WHERE id IS NOT NULL;
  UPDATE repurchase_wallets SET balance = 0, total_credited = 0, total_spent     = 0, updated_at = now() WHERE id IS NOT NULL;
  UPDATE affiliate_wallets  SET balance = 0, total_earned = 0, total_transferred = 0, updated_at = now() WHERE id IS NOT NULL;

  -- Reset every member's business/PV/BV/pair counters (tree, profile, status untouched)
  UPDATE mlm_members SET
    left_bv = 0, right_bv = 0,
    total_left_bv = 0, total_right_bv = 0,
    carry_forward_left_bv = 0, carry_forward_right_bv = 0,
    repurchase_left_pv = 0, repurchase_right_pv = 0,
    cf_repurchase_left_pv = 0, cf_repurchase_right_pv = 0,
    left_active_count = 0, right_active_count = 0,
    cf_left_count = 0, cf_right_count = 0,
    total_matched_pairs = 0, today_matched_pairs = 0,
    today_pair_commission = 0, total_pair_commission = 0,
    paid_commission = 0, pending_commission = 0,
    daily_income = 0, weekly_income = 0,
    repurchase_daily_income = 0, repurchase_weekly_income = 0,
    total_pairs = 0, today_pairs = 0,
    today_repurchase_pairs = 0, total_repurchase_pairs = 0,
    last_pair_date = NULL,
    last_income_date = NULL, last_income_week = NULL,
    last_repurchase_income_date = NULL, last_repurchase_income_week = NULL,
    rank = 'Starter',
    updated_at = now()
  WHERE id IS NOT NULL;

  IF p_reset_orders THEN
    UPDATE orders SET pv_credited = false, total_pv = 0 WHERE pv_credited = true OR total_pv <> 0;
  END IF;

  v_counts := jsonb_build_object(
    'members_reset', v_members,
    'wallets_reset', v_wallets,
    'income_rows_deleted', v_income,
    'matching_rows_deleted', v_matching,
    'orders_flagged', p_reset_orders
  );

  INSERT INTO business_reset_logs(admin_id, admin_name, admin_code, backup_id, records_reset, status, reset_orders)
    VALUES (v_admin, v_admin_name, v_admin_code, v_backup_id, v_counts, 'success', p_reset_orders)
    RETURNING id INTO v_log_id;

  RETURN jsonb_build_object(
    'success', true,
    'log_id', v_log_id,
    'backup_id', v_backup_id,
    'records', v_counts
  );
EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS
    v_err_msg     = MESSAGE_TEXT,
    v_err_detail  = PG_EXCEPTION_DETAIL,
    v_err_context = PG_EXCEPTION_CONTEXT;

  BEGIN
    INSERT INTO business_reset_logs(admin_id, admin_name, admin_code, backup_id, records_reset, status, error_message, reset_orders)
      VALUES (v_admin, v_admin_name, v_admin_code, v_backup_id, COALESCE(v_counts,'{}'::jsonb), 'failed',
              v_err_msg || COALESCE(' | ' || NULLIF(v_err_detail,''), '') || COALESCE(' | ctx: ' || NULLIF(v_err_context,''), ''),
              p_reset_orders);
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RAISE EXCEPTION 'Reset failed: % %', v_err_msg, COALESCE('(' || v_err_detail || ')','');
END $function$;

CREATE OR REPLACE FUNCTION public.admin_adjust_direct_wallet(p_user_id uuid, p_amount numeric, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_admin uuid := auth.uid();
BEGIN
  IF NOT has_role(v_admin, 'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF p_user_id = v_admin THEN RAISE EXCEPTION 'Admins cannot adjust their own wallet'; END IF;
  PERFORM ensure_direct_wallet(p_user_id);

  INSERT INTO direct_wallet_transactions(user_id, event_type, amount, direction, description, created_by)
    VALUES (p_user_id, 'admin_adjustment', ABS(p_amount),
            CASE WHEN p_amount >= 0 THEN 'credit' ELSE 'debit' END,
            COALESCE(p_note, 'Admin adjustment'), v_admin);

  UPDATE direct_wallets SET
    balance = balance + p_amount,
    total_earned = total_earned + GREATEST(p_amount, 0),
    updated_at = now()
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object('success', true);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_adjust_repurchase_wallet(p_user_id uuid, p_amount numeric, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_admin uuid := auth.uid(); v_new_balance numeric;
BEGIN
  IF NOT has_role(v_admin, 'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF p_user_id = v_admin THEN RAISE EXCEPTION 'Admins cannot adjust their own wallet'; END IF;
  IF p_amount = 0 THEN RAISE EXCEPTION 'Amount cannot be zero'; END IF;
  PERFORM ensure_repurchase_wallet(p_user_id);

  IF p_amount > 0 THEN
    UPDATE repurchase_wallets SET balance = balance + p_amount, total_credited = total_credited + p_amount, updated_at = now() WHERE user_id = p_user_id;
    INSERT INTO repurchase_wallet_transactions(user_id, direction, amount, source, description, created_by)
      VALUES (p_user_id, 'credit', p_amount, 'admin_adjustment', COALESCE(p_note,'Admin credit'), v_admin);
  ELSE
    SELECT balance INTO v_new_balance FROM repurchase_wallets WHERE user_id = p_user_id FOR UPDATE;
    IF v_new_balance + p_amount < 0 THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
    UPDATE repurchase_wallets SET balance = balance + p_amount, total_spent = total_spent + ABS(p_amount), updated_at = now() WHERE user_id = p_user_id;
    INSERT INTO repurchase_wallet_transactions(user_id, direction, amount, source, description, created_by)
      VALUES (p_user_id, 'debit', ABS(p_amount), 'admin_adjustment', COALESCE(p_note,'Admin debit'), v_admin);
  END IF;
  RETURN jsonb_build_object('success', true);
END; $function$;

-- Suspended accounts lose privileged roles everywhere
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
     AND (_role = 'user'::app_role OR NOT EXISTS (
           SELECT 1 FROM public.profiles WHERE user_id = _user_id AND suspended_at IS NOT NULL));
$$;

-- Admins cannot write their own wallet rows
DROP POLICY IF EXISTS "Admins manage all direct wallets" ON public.direct_wallets;
CREATE POLICY "Admins manage other direct wallets" ON public.direct_wallets FOR ALL
  USING (has_role(auth.uid(),'admin'::app_role) AND user_id <> auth.uid())
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) AND user_id <> auth.uid());
CREATE POLICY "Admins view all direct wallets" ON public.direct_wallets FOR SELECT USING (has_role(auth.uid(),'admin'::app_role));
DROP POLICY IF EXISTS "Admins manage all repurchase wallets" ON public.repurchase_wallets;
CREATE POLICY "Admins manage other repurchase wallets" ON public.repurchase_wallets FOR ALL
  USING (has_role(auth.uid(),'admin'::app_role) AND user_id <> auth.uid())
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) AND user_id <> auth.uid());
CREATE POLICY "Admins view all repurchase wallets" ON public.repurchase_wallets FOR SELECT USING (has_role(auth.uid(),'admin'::app_role));
DROP POLICY IF EXISTS "Admins manage affiliate wallets" ON public.affiliate_wallets;
CREATE POLICY "Admins manage other affiliate wallets" ON public.affiliate_wallets FOR ALL
  USING (has_role(auth.uid(),'admin'::app_role) AND user_id <> auth.uid())
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) AND user_id <> auth.uid());
CREATE POLICY "Admins view all affiliate wallets" ON public.affiliate_wallets FOR SELECT USING (has_role(auth.uid(),'admin'::app_role));

-- Staff may update order fulfilment but not money/ownership fields
CREATE OR REPLACE FUNCTION public.guard_staff_order_update()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.affiliate_user_id IS DISTINCT FROM OLD.affiliate_user_id
     OR NEW.affiliate_commission IS DISTINCT FROM OLD.affiliate_commission
     OR NEW.total IS DISTINCT FROM OLD.total
     OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.total_pv IS DISTINCT FROM OLD.total_pv
     OR NEW.pv_credited IS DISTINCT FROM OLD.pv_credited
     OR NEW.razorpay_payment_id IS DISTINCT FROM OLD.razorpay_payment_id THEN
    RAISE EXCEPTION 'Only admins can change payment, owner or amount fields';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_staff_order_update ON public.orders;
CREATE TRIGGER trg_guard_staff_order_update BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.guard_staff_order_update();
DROP POLICY IF EXISTS "Staff manage orders" ON public.orders;
CREATE POLICY "Staff view orders" ON public.orders FOR SELECT USING (has_role(auth.uid(),'staff'::app_role));
CREATE POLICY "Staff update orders" ON public.orders FOR UPDATE USING (has_role(auth.uid(),'staff'::app_role)) WITH CHECK (has_role(auth.uid(),'staff'::app_role));

-- Customer care & complaints: admins only
DROP POLICY IF EXISTS "Staff+ can manage customer_care" ON public.customer_care;
CREATE POLICY "Admins manage customer_care" ON public.customer_care FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));
DROP POLICY IF EXISTS "Staff+ can manage complaints" ON public.complaints;
CREATE POLICY "Admins manage complaints" ON public.complaints FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));

-- Service centers must be active
DROP POLICY IF EXISTS "Center users can view assigned epins" ON public.epins;
CREATE POLICY "Center users can view assigned epins" ON public.epins FOR SELECT
  USING (assigned_to_center IN (SELECT id FROM service_centers WHERE user_id = auth.uid() AND status = 'active'));
DROP POLICY IF EXISTS "Center users can update assigned epins" ON public.epins;
CREATE POLICY "Center users can update assigned epins" ON public.epins FOR UPDATE
  USING (assigned_to_center IN (SELECT id FROM service_centers WHERE user_id = auth.uid() AND status = 'active'))
  WITH CHECK (assigned_to_center IN (SELECT id FROM service_centers WHERE user_id = auth.uid() AND status = 'active'));
DROP POLICY IF EXISTS "Center users can view own transfers" ON public.epin_transfers;
CREATE POLICY "Center users can view own transfers" ON public.epin_transfers FOR SELECT
  USING (to_center_id IN (SELECT id FROM service_centers WHERE user_id = auth.uid() AND status = 'active'));

-- Training content: active members only
DROP POLICY IF EXISTS "Members and admins view videos" ON public.training_videos;
CREATE POLICY "Members and admins view videos" ON public.training_videos FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role)
         OR EXISTS (SELECT 1 FROM mlm_members m WHERE m.user_id = auth.uid() AND m.status = 'active'));
DROP POLICY IF EXISTS "Members and admins view materials" ON public.training_materials;
CREATE POLICY "Members and admins view materials" ON public.training_materials FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role)
         OR EXISTS (SELECT 1 FROM mlm_members m WHERE m.user_id = auth.uid() AND m.status = 'active'));

-- Audit log reads need 2FA
DROP POLICY IF EXISTS "Admins manage activity logs" ON public.admin_activity_logs;
CREATE POLICY "Admins read activity logs with 2FA" ON public.admin_activity_logs FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) AND public.admin_2fa_satisfied());
CREATE POLICY "Admins write activity logs" ON public.admin_activity_logs FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(),'admin'::app_role));

-- Unguessable grievance ticket numbers
CREATE OR REPLACE FUNCTION public.submit_grievance(p_name text, p_mobile text, p_email text, p_member_code text, p_category text, p_description text)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t text; tid uuid;
BEGIN
  IF length(trim(coalesce(p_name,''))) < 2 OR length(p_name) > 100 THEN RAISE EXCEPTION 'Invalid name'; END IF;
  IF regexp_replace(coalesce(p_mobile,''),'\D','','g') !~ '^\d{10,12}$' THEN RAISE EXCEPTION 'Invalid mobile'; END IF;
  IF length(trim(coalesce(p_description,''))) < 10 OR length(p_description) > 3000 THEN RAISE EXCEPTION 'Description must be 10-3000 characters'; END IF;
  IF p_category NOT IN ('product','delivery','refund','return','payment','direct_seller','commission','kyc','account','misleading','other') THEN RAISE EXCEPTION 'Invalid category'; END IF;
  t := 'GR' || to_char(now(),'YYMMDD') || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  INSERT INTO grievance_tickets(ticket_no,user_id,name,email,mobile,member_code,category,description)
  VALUES (t, auth.uid(), trim(p_name), nullif(trim(p_email),''), regexp_replace(p_mobile,'\D','','g'), nullif(trim(p_member_code),''), p_category, trim(p_description))
  RETURNING id INTO tid;
  INSERT INTO grievance_ticket_events(ticket_id,actor_id,action,to_status) VALUES (tid,auth.uid(),'created','open');
  RETURN t;
END $function$;

-- Backend-only routines
REVOKE EXECUTE ON FUNCTION public.auto_upgrade_position(uuid,int4) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.process_pair_matching_v2(uuid,numeric) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credit_order_affiliate(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text,text,int8,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text,int4,int4) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_email(text,int8) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_registration_duplicates(text,text,text,text,uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_income_summary(uuid,timestamptz,timestamptz) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_team_business_summary(uuid,timestamptz,timestamptz) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_weekly_team_joinings(uuid,timestamptz,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auto_upgrade_position(uuid,int4), public.process_pair_matching_v2(uuid,numeric), public.credit_order_affiliate(uuid), public.move_to_dlq(text,text,int8,jsonb), public.read_email_batch(text,int4,int4), public.delete_email(text,int8) TO service_role;

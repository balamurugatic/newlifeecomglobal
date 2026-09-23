CREATE OR REPLACE FUNCTION public.is_live_user(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_user_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user_id)
     AND EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.user_id = p_user_id AND pr.deleted_at IS NULL)
$$;

CREATE OR REPLACE FUNCTION public.guard_commission_live_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_live_user(NEW.user_id) THEN
    RAISE EXCEPTION 'Commission blocked: user % does not exist or was deleted', NEW.user_id;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_live_user_mlm_income ON public.mlm_income;
CREATE TRIGGER trg_guard_live_user_mlm_income
BEFORE INSERT ON public.mlm_income
FOR EACH ROW EXECUTE FUNCTION public.guard_commission_live_user();

DROP TRIGGER IF EXISTS trg_guard_live_user_matching_logs ON public.mlm_matching_income_logs;
CREATE TRIGGER trg_guard_live_user_matching_logs
BEFORE INSERT ON public.mlm_matching_income_logs
FOR EACH ROW EXECUTE FUNCTION public.guard_commission_live_user();

CREATE OR REPLACE FUNCTION public.admin_commission_report(p_start timestamptz, p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_summary jsonb; v_rows jsonb;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT jsonb_build_object(
    'transactions', COUNT(*),
    'earning_users', COUNT(DISTINCT user_id),
    'total_commission', COALESCE(SUM(amount),0),
    'pair_matching', COALESCE(SUM(amount) FILTER (WHERE type='binary_matching'),0),
    'direct_referral', COALESCE(SUM(amount) FILTER (WHERE type='direct_referral'),0),
    'repurchase', COALESCE(SUM(amount) FILTER (WHERE type='repurchase'),0),
    'credited_count', COUNT(*) FILTER (WHERE status='credited'),
    'pending_count', COUNT(*) FILTER (WHERE status='pending'),
    'cancelled_count', COUNT(*) FILTER (WHERE status NOT IN ('credited','pending'))
  ) INTO v_summary
  FROM mlm_income
  WHERE created_at >= p_start AND created_at < p_end
    AND public.is_live_user(user_id);

  v_summary := v_summary || (
    SELECT jsonb_build_object(
      'gross_commission', COALESCE(SUM(gross_amount),0),
      'admin_charge', COALESCE(SUM(admin_charge),0),
      'tds', COALESCE(SUM(tds_amount),0),
      'repurchase_deduction', COALESCE(SUM(repurchase_amount),0),
      'net_commission', COALESCE(SUM(net_amount),0),
      'total_pairs', COALESCE(SUM(pairs_matched),0),
      'matching_pv', COALESCE(SUM(matching_pv),0)
    ) FROM mlm_matching_income_logs
    WHERE created_at >= p_start AND created_at < p_end
      AND public.is_live_user(user_id));

  SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) INTO v_rows FROM (
    SELECT jsonb_build_object(
      'user_id', COALESCE(m.member_code, left(u.user_id::text,8)),
      'user_name', COALESCE(p.full_name,'—'),
      'pair_count', u.pairs,
      'matching_pv', u.matching_pv,
      'pair_commission', u.pair_comm,
      'direct_commission', u.direct_comm,
      'repurchase_commission', u.repurchase_comm,
      'gross_commission', u.gross,
      'deduction', u.deduction,
      'net_commission', u.net,
      'sales', COALESCE((SELECT SUM(o.total) FROM orders o
        WHERE o.user_id = u.user_id AND o.payment_status='paid'
          AND o.created_at >= p_start AND o.created_at < p_end),0),
      'paid_amount', COALESCE((SELECT SUM(w.amount) FROM withdrawal_requests w
        WHERE w.user_id = u.user_id AND w.status='paid'),0),
      'pending_amount', COALESCE((SELECT SUM(w.amount) FROM withdrawal_requests w
        WHERE w.user_id = u.user_id AND w.status IN ('pending','processing','approved')),0),
      'wallet_balance', COALESCE((SELECT wa.balance FROM wallets wa WHERE wa.user_id = u.user_id),0)
    ) AS x
    FROM (
      SELECT i.user_id,
        COALESCE(SUM(i.amount) FILTER (WHERE i.type='binary_matching'),0) AS pair_comm,
        COALESCE(SUM(i.amount) FILTER (WHERE i.type='direct_referral'),0) AS direct_comm,
        COALESCE(SUM(i.amount) FILTER (WHERE i.type='repurchase'),0) AS repurchase_comm,
        COALESCE(SUM(i.amount),0) AS net,
        COALESCE((SELECT SUM(l.pairs_matched) FROM mlm_matching_income_logs l
          WHERE l.user_id=i.user_id AND l.created_at >= p_start AND l.created_at < p_end),0) AS pairs,
        COALESCE((SELECT SUM(l.matching_pv) FROM mlm_matching_income_logs l
          WHERE l.user_id=i.user_id AND l.created_at >= p_start AND l.created_at < p_end),0) AS matching_pv,
        COALESCE((SELECT SUM(l.gross_amount) FROM mlm_matching_income_logs l
          WHERE l.user_id=i.user_id AND l.created_at >= p_start AND l.created_at < p_end),0) AS gross,
        COALESCE((SELECT SUM(l.admin_charge + l.tds_amount + l.repurchase_amount)
          FROM mlm_matching_income_logs l
          WHERE l.user_id=i.user_id AND l.created_at >= p_start AND l.created_at < p_end),0) AS deduction
      FROM mlm_income i
      WHERE i.created_at >= p_start AND i.created_at < p_end AND i.status='credited'
        AND public.is_live_user(i.user_id)
      GROUP BY i.user_id
    ) u
    LEFT JOIN profiles p ON p.user_id = u.user_id
    LEFT JOIN mlm_members m ON m.user_id = u.user_id
    ORDER BY u.net DESC LIMIT 2000
  ) t;

  RETURN jsonb_build_object('summary', v_summary, 'rows', v_rows);
END $$;
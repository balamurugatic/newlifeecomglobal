-- =========================================================
-- 1. WALLET LEDGER
-- =========================================================
CREATE TABLE IF NOT EXISTS public.wallet_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  withdrawal_id uuid REFERENCES public.withdrawal_requests(id) ON DELETE SET NULL,
  transaction_type text NOT NULL,
  amount numeric NOT NULL,
  previous_balance numeric NOT NULL DEFAULT 0,
  new_balance numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'completed',
  reference text,
  admin_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.wallet_ledger TO authenticated;
GRANT ALL ON public.wallet_ledger TO service_role;
ALTER TABLE public.wallet_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own ledger" ON public.wallet_ledger;
CREATE POLICY "Users view own ledger" ON public.wallet_ledger
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins manage ledger" ON public.wallet_ledger;
CREATE POLICY "Admins manage ledger" ON public.wallet_ledger
  FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_wallet_ledger_withdrawal_type
  ON public.wallet_ledger(withdrawal_id, transaction_type)
  WHERE withdrawal_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wallet_ledger_user ON public.wallet_ledger(user_id, created_at DESC);

-- =========================================================
-- 2. FINANCIAL AUDIT LOG
-- =========================================================
CREATE TABLE IF NOT EXISTS public.financial_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_kind text NOT NULL DEFAULT 'admin',
  action text NOT NULL,
  user_id uuid,
  amount numeric,
  old_status text,
  new_status text,
  previous_balance numeric,
  new_balance numeric,
  reference_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.financial_audit_log TO authenticated;
GRANT ALL ON public.financial_audit_log TO service_role;
ALTER TABLE public.financial_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read financial audit" ON public.financial_audit_log;
CREATE POLICY "Admins read financial audit" ON public.financial_audit_log
  FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE INDEX IF NOT EXISTS idx_fin_audit_created ON public.financial_audit_log(created_at DESC);

-- =========================================================
-- 3. WITHDRAWAL REQUESTS: richer workflow
-- =========================================================
ALTER TABLE public.withdrawal_requests
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS failure_reason text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS wallet_deducted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS wallet_released boolean NOT NULL DEFAULT false;

ALTER TABLE public.withdrawal_requests DROP CONSTRAINT IF EXISTS withdrawal_requests_status_check;
ALTER TABLE public.withdrawal_requests ADD CONSTRAINT withdrawal_requests_status_check
  CHECK (status IN ('pending','processing','approved','paid','failed','rejected','cancelled'));

-- Backfill: historical approved/paid rows were already deducted
UPDATE public.withdrawal_requests
   SET wallet_deducted = true
 WHERE status IN ('approved','paid','processing') AND wallet_deducted = false;

UPDATE public.withdrawal_requests
   SET payment_method = COALESCE(payment_method,
     CASE WHEN upi_id IS NOT NULL AND upi_id <> '' THEN 'upi' ELSE 'bank' END);

CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON public.withdrawal_requests(status);
CREATE INDEX IF NOT EXISTS idx_withdrawals_created ON public.withdrawal_requests(created_at DESC);

-- =========================================================
-- 4. WALLET RECALC (single source of truth)
-- =========================================================
CREATE OR REPLACE FUNCTION public.recalc_main_wallet(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_earned numeric := 0;
  v_withdrawn numeric := 0;
  v_balance numeric := 0;
BEGIN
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
END $$;

-- =========================================================
-- 5. IDEMPOTENT WITHDRAWAL PROCESSOR
-- =========================================================
CREATE OR REPLACE FUNCTION public.admin_process_withdrawal(
  p_request_id uuid, p_status text, p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r withdrawal_requests%ROWTYPE;
  v_bal numeric := 0;
  v_new numeric := 0;
  v_deducted boolean := false;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_status NOT IN ('processing','approved','paid','failed','rejected','cancelled') THEN
    RAISE EXCEPTION 'Invalid status: %', p_status;
  END IF;

  SELECT * INTO r FROM withdrawal_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;

  -- Terminal states cannot change; same-status calls are no-ops (idempotent)
  IF r.status = p_status THEN
    RETURN jsonb_build_object('skipped','no_change','status',r.status);
  END IF;
  IF r.status IN ('paid','rejected','cancelled') THEN
    RETURN jsonb_build_object('skipped','already_processed','status',r.status);
  END IF;
  IF p_status IN ('processing','approved') AND r.status NOT IN ('pending','processing','approved','failed') THEN
    RETURN jsonb_build_object('skipped','invalid_transition','status',r.status);
  END IF;

  -- Deduct exactly once when the money is committed/reserved
  IF p_status IN ('processing','approved','paid') AND r.wallet_deducted = false THEN
    INSERT INTO wallets(user_id) VALUES (r.user_id) ON CONFLICT (user_id) DO NOTHING;
    SELECT balance INTO v_bal FROM wallets WHERE user_id = r.user_id FOR UPDATE;
    v_bal := COALESCE(v_bal,0);
    IF v_bal < r.amount THEN
      RAISE EXCEPTION 'Insufficient wallet balance: available %, requested %', v_bal, r.amount;
    END IF;
    v_new := v_bal - r.amount;

    -- Unique index on (withdrawal_id, transaction_type) blocks any double deduction
    INSERT INTO wallet_ledger(user_id, withdrawal_id, transaction_type, amount,
      previous_balance, new_balance, status, reference, admin_id, note)
    VALUES (r.user_id, r.id, 'WITHDRAWAL', -r.amount, v_bal, v_new, 'completed',
      'WD-' || left(r.id::text,8), auth.uid(), p_notes);

    UPDATE wallets SET balance = v_new,
      total_withdrawn = COALESCE(total_withdrawn,0) + r.amount, updated_at = now()
    WHERE user_id = r.user_id;

    v_deducted := true;

    INSERT INTO financial_audit_log(actor_id, action, user_id, amount, old_status,
      new_status, previous_balance, new_balance, reference_id, reason)
    VALUES (auth.uid(),'wallet_deducted',r.user_id,r.amount,r.status,p_status,v_bal,v_new,r.id,p_notes);
  END IF;

  -- Rejected / cancelled: release any held amount back (reversal entry)
  IF p_status IN ('rejected','cancelled') AND r.wallet_deducted = true AND r.wallet_released = false THEN
    SELECT balance INTO v_bal FROM wallets WHERE user_id = r.user_id FOR UPDATE;
    v_bal := COALESCE(v_bal,0);
    v_new := v_bal + r.amount;
    INSERT INTO wallet_ledger(user_id, withdrawal_id, transaction_type, amount,
      previous_balance, new_balance, status, reference, admin_id, note)
    VALUES (r.user_id, r.id, 'WITHDRAWAL_REVERSAL', r.amount, v_bal, v_new, 'completed',
      'RV-' || left(r.id::text,8), auth.uid(), COALESCE(p_notes,'released on '||p_status))
    ON CONFLICT DO NOTHING;
    UPDATE wallets SET balance = v_new,
      total_withdrawn = GREATEST(COALESCE(total_withdrawn,0) - r.amount,0), updated_at = now()
    WHERE user_id = r.user_id;
    UPDATE withdrawal_requests SET wallet_released = true WHERE id = r.id;
    INSERT INTO financial_audit_log(actor_id, action, user_id, amount, old_status,
      new_status, previous_balance, new_balance, reference_id, reason)
    VALUES (auth.uid(),'wallet_reversed',r.user_id,r.amount,r.status,p_status,v_bal,v_new,r.id,p_notes);
  END IF;

  UPDATE withdrawal_requests SET
    status = p_status,
    admin_notes = COALESCE(p_notes, admin_notes),
    failure_reason = CASE WHEN p_status = 'failed' THEN COALESCE(p_notes, failure_reason) ELSE failure_reason END,
    wallet_deducted = wallet_deducted OR v_deducted,
    approved_at = CASE WHEN p_status IN ('approved','processing') AND approved_at IS NULL THEN now() ELSE approved_at END,
    paid_at = CASE WHEN p_status = 'paid' THEN now() ELSE paid_at END,
    processed_at = now(),
    processed_by = auth.uid()
  WHERE id = p_request_id;

  INSERT INTO financial_audit_log(actor_id, action, user_id, amount, old_status,
    new_status, reference_id, reason)
  VALUES (auth.uid(),'withdrawal_'||p_status,r.user_id,r.amount,r.status,p_status,r.id,p_notes);

  RETURN jsonb_build_object('status',p_status,'amount',r.amount,'user_id',r.user_id,
    'deducted',v_deducted);
END $$;

-- Release a held amount after a failed payout
CREATE OR REPLACE FUNCTION public.admin_release_withdrawal_hold(
  p_request_id uuid, p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r withdrawal_requests%ROWTYPE; v_bal numeric; v_new numeric;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT * INTO r FROM withdrawal_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF r.wallet_deducted = false OR r.wallet_released = true THEN
    RETURN jsonb_build_object('skipped','nothing_to_release');
  END IF;
  IF r.status = 'paid' THEN
    RAISE EXCEPTION 'Cannot release a paid withdrawal';
  END IF;

  SELECT balance INTO v_bal FROM wallets WHERE user_id = r.user_id FOR UPDATE;
  v_bal := COALESCE(v_bal,0); v_new := v_bal + r.amount;

  INSERT INTO wallet_ledger(user_id, withdrawal_id, transaction_type, amount,
    previous_balance, new_balance, status, reference, admin_id, note)
  VALUES (r.user_id, r.id, 'WITHDRAWAL_REVERSAL', r.amount, v_bal, v_new, 'completed',
    'RV-' || left(r.id::text,8), auth.uid(), COALESCE(p_reason,'failed payout release'));

  UPDATE wallets SET balance = v_new,
    total_withdrawn = GREATEST(COALESCE(total_withdrawn,0) - r.amount,0), updated_at = now()
  WHERE user_id = r.user_id;

  UPDATE withdrawal_requests SET wallet_released = true,
    admin_notes = COALESCE(p_reason, admin_notes), processed_at = now(),
    processed_by = auth.uid() WHERE id = r.id;

  INSERT INTO financial_audit_log(actor_id, action, user_id, amount, old_status,
    new_status, previous_balance, new_balance, reference_id, reason)
  VALUES (auth.uid(),'wallet_reversed',r.user_id,r.amount,r.status,r.status,v_bal,v_new,r.id,p_reason);

  RETURN jsonb_build_object('released',r.amount,'new_balance',v_new);
END $$;

-- =========================================================
-- 6. REPORT RPCs (admin only, DB is source of truth)
-- =========================================================
CREATE OR REPLACE FUNCTION public.admin_business_report(p_start timestamptz, p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_summary jsonb; v_rows jsonb;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT jsonb_build_object(
    'total_orders', COUNT(*),
    'total_sales_amount', COALESCE(SUM(total),0),
    'paid_sales_amount', COALESCE(SUM(total) FILTER (WHERE payment_status='paid'),0),
    'paid_orders', COUNT(*) FILTER (WHERE payment_status='paid'),
    'pending_orders', COUNT(*) FILTER (WHERE payment_status='pending'),
    'cancelled_orders', COUNT(*) FILTER (WHERE order_status='cancelled'),
    'refunded_orders', COUNT(*) FILTER (WHERE payment_status='refunded' OR order_status='refunded'),
    'total_pv', COALESCE(SUM(total_pv),0),
    'selling_users', COUNT(DISTINCT user_id)
  ) INTO v_summary
  FROM orders WHERE created_at >= p_start AND created_at < p_end;

  SELECT COALESCE(jsonb_agg(x ORDER BY x->>'date' DESC),'[]'::jsonb) INTO v_rows FROM (
    SELECT jsonb_build_object(
      'date', o.created_at,
      'order_id', o.order_number,
      'user_id', COALESCE(m.member_code,'GUEST'),
      'user_name', COALESCE(p.full_name, o.guest_name,'Guest'),
      'product', COALESCE((SELECT string_agg(oi.product_name,', ') FROM order_items oi WHERE oi.order_id=o.id),'—'),
      'amount', o.total,
      'payment_status', o.payment_status,
      'order_status', o.order_status,
      'pv', o.total_pv,
      'commission', COALESCE((SELECT SUM(i.amount) FROM mlm_income i WHERE i.from_order_id=o.id),0),
      'commission_status', CASE WHEN EXISTS (SELECT 1 FROM mlm_income i WHERE i.from_order_id=o.id)
        THEN 'credited' ELSE 'none' END
    ) AS x
    FROM orders o
    LEFT JOIN profiles p ON p.user_id = o.user_id
    LEFT JOIN mlm_members m ON m.user_id = o.user_id
    WHERE o.created_at >= p_start AND o.created_at < p_end
    ORDER BY o.created_at DESC LIMIT 2000
  ) t;

  RETURN jsonb_build_object(
    'summary', v_summary || jsonb_build_object(
      'new_users', (SELECT COUNT(*) FROM profiles WHERE created_at >= p_start AND created_at < p_end AND deleted_at IS NULL),
      'active_members', (SELECT COUNT(*) FROM mlm_members WHERE status = 'active')
    ),
    'rows', v_rows);
END $$;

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
  FROM mlm_income WHERE created_at >= p_start AND created_at < p_end;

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
    WHERE created_at >= p_start AND created_at < p_end);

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
      GROUP BY i.user_id
    ) u
    LEFT JOIN profiles p ON p.user_id = u.user_id
    LEFT JOIN mlm_members m ON m.user_id = u.user_id
    ORDER BY u.net DESC LIMIT 2000
  ) t;

  RETURN jsonb_build_object('summary', v_summary, 'rows', v_rows);
END $$;

CREATE OR REPLACE FUNCTION public.admin_payments_report(p_start timestamptz, p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_rows jsonb; v_summary jsonb;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT COALESCE(jsonb_agg(x ORDER BY x->>'payment_date' DESC),'[]'::jsonb) INTO v_rows FROM (
    SELECT jsonb_build_object(
      'withdrawal_id', left(w.id::text,8),
      'user_id', COALESCE(m.member_code, left(w.user_id::text,8)),
      'user_name', COALESCE(p.full_name,'—'),
      'type', 'Commission Payout',
      'gross_amount', w.amount,
      'deduction', 0,
      'net_amount', w.amount,
      'payment_date', COALESCE(w.paid_at, w.processed_at, w.created_at),
      'payment_reference', COALESCE(w.payment_reference, 'WD-'||left(w.id::text,8)),
      'payment_method', COALESCE(w.payment_method,'bank'),
      'status', w.status
    ) AS x
    FROM withdrawal_requests w
    LEFT JOIN profiles p ON p.user_id = w.user_id
    LEFT JOIN mlm_members m ON m.user_id = w.user_id
    WHERE COALESCE(w.paid_at, w.processed_at, w.created_at) >= p_start
      AND COALESCE(w.paid_at, w.processed_at, w.created_at) < p_end
    LIMIT 2000
  ) t;

  SELECT jsonb_build_object(
    'users_paid', COUNT(DISTINCT user_id) FILTER (WHERE status='paid'),
    'total_paid', COALESCE(SUM(amount) FILTER (WHERE status='paid'),0),
    'total_processing', COALESCE(SUM(amount) FILTER (WHERE status IN ('processing','approved')),0),
    'total_pending', COALESCE(SUM(amount) FILTER (WHERE status='pending'),0),
    'total_failed', COALESCE(SUM(amount) FILTER (WHERE status='failed'),0),
    'total_rejected', COALESCE(SUM(amount) FILTER (WHERE status IN ('rejected','cancelled')),0)
  ) INTO v_summary
  FROM withdrawal_requests
  WHERE COALESCE(paid_at, processed_at, created_at) >= p_start
    AND COALESCE(paid_at, processed_at, created_at) < p_end;

  v_summary := v_summary || jsonb_build_object(
    'remaining_payable', (SELECT COALESCE(SUM(balance),0) FROM wallets));

  RETURN jsonb_build_object('summary', v_summary, 'rows', v_rows);
END $$;

CREATE OR REPLACE FUNCTION public.admin_withdrawal_report(p_start timestamptz, p_end timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_summary jsonb; v_rows jsonb;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT jsonb_build_object(
    'requests', COUNT(*),
    'requested_amount', COALESCE(SUM(amount),0),
    'approved_amount', COALESCE(SUM(amount) FILTER (WHERE status='approved'),0),
    'paid_amount', COALESCE(SUM(amount) FILTER (WHERE status='paid'),0),
    'processing_amount', COALESCE(SUM(amount) FILTER (WHERE status='processing'),0),
    'pending_amount', COALESCE(SUM(amount) FILTER (WHERE status='pending'),0),
    'failed_amount', COALESCE(SUM(amount) FILTER (WHERE status='failed'),0),
    'rejected_amount', COALESCE(SUM(amount) FILTER (WHERE status IN ('rejected','cancelled')),0)
  ) INTO v_summary
  FROM withdrawal_requests WHERE created_at >= p_start AND created_at < p_end;

  v_summary := v_summary || jsonb_build_object(
    'remaining_payable', (SELECT COALESCE(SUM(balance),0) FROM wallets));

  SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) INTO v_rows FROM (
    SELECT jsonb_build_object(
      'user_id', COALESCE(m.member_code, left(w.user_id::text,8)),
      'user_name', COALESCE(p.full_name,'—'),
      'requests', COUNT(*),
      'requested', COALESCE(SUM(w.amount),0),
      'approved', COALESCE(SUM(w.amount) FILTER (WHERE w.status='approved'),0),
      'paid', COALESCE(SUM(w.amount) FILTER (WHERE w.status='paid'),0),
      'pending', COALESCE(SUM(w.amount) FILTER (WHERE w.status IN ('pending','processing')),0),
      'failed', COALESCE(SUM(w.amount) FILTER (WHERE w.status='failed'),0),
      'rejected', COALESCE(SUM(w.amount) FILTER (WHERE w.status IN ('rejected','cancelled')),0),
      'wallet_balance', COALESCE(MAX(wa.balance),0)
    ) AS x
    FROM withdrawal_requests w
    LEFT JOIN profiles p ON p.user_id = w.user_id
    LEFT JOIN mlm_members m ON m.user_id = w.user_id
    LEFT JOIN wallets wa ON wa.user_id = w.user_id
    WHERE w.created_at >= p_start AND w.created_at < p_end
    GROUP BY w.user_id, m.member_code, p.full_name
    LIMIT 2000
  ) t;

  RETURN jsonb_build_object('summary', v_summary, 'rows', v_rows);
END $$;

-- =========================================================
-- 7. RECONCILIATION
-- =========================================================
CREATE OR REPLACE FUNCTION public.admin_finance_reconciliation()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v jsonb;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) INTO v FROM (
    -- Wallet balance mismatch vs derived truth
    SELECT jsonb_build_object(
      'issue','Wallet balance mismatch',
      'user_name', COALESCE(p.full_name,'—'),
      'user_id', COALESCE(m.member_code, left(w.user_id::text,8)),
      'reference', NULL,
      'expected', d.expected,
      'actual', w.balance,
      'difference', ROUND(w.balance - d.expected, 2),
      'severity','critical',
      'action','Run wallet recalculation for this user'
    ) AS x
    FROM wallets w
    LEFT JOIN profiles p ON p.user_id = w.user_id
    LEFT JOIN mlm_members m ON m.user_id = w.user_id
    JOIN LATERAL (
      SELECT GREATEST(
        COALESCE((SELECT SUM(amount) FROM mlm_income i WHERE i.user_id=w.user_id AND i.status='credited'),0)
        - COALESCE((SELECT SUM(amount) FROM withdrawal_requests r
            WHERE r.user_id=w.user_id AND r.wallet_deducted AND NOT r.wallet_released),0)
        - COALESCE((SELECT SUM(amount) FROM payout_requests pr
            WHERE pr.user_id=w.user_id AND pr.status IN ('paid','processing')),0), 0) AS expected
    ) d ON true
    WHERE ABS(w.balance - d.expected) > 0.01

    UNION ALL
    -- Negative balance
    SELECT jsonb_build_object('issue','Negative wallet balance',
      'user_name', COALESCE(p.full_name,'—'),
      'user_id', COALESCE(m.member_code, left(w.user_id::text,8)),
      'reference', NULL, 'expected', 0, 'actual', w.balance,
      'difference', w.balance, 'severity','critical',
      'action','Recalculate wallet and review ledger')
    FROM wallets w
    LEFT JOIN profiles p ON p.user_id = w.user_id
    LEFT JOIN mlm_members m ON m.user_id = w.user_id
    WHERE w.balance < 0

    UNION ALL
    -- Deducted but no ledger record
    SELECT jsonb_build_object('issue','Withdrawal deducted without ledger entry',
      'user_name', COALESCE(p.full_name,'—'),
      'user_id', COALESCE(m.member_code, left(r.user_id::text,8)),
      'reference','WD-'||left(r.id::text,8),
      'expected', r.amount, 'actual', 0, 'difference', r.amount,
      'severity','warning','action','Create a correcting ledger entry')
    FROM withdrawal_requests r
    LEFT JOIN profiles p ON p.user_id = r.user_id
    LEFT JOIN mlm_members m ON m.user_id = r.user_id
    WHERE r.wallet_deducted = true
      AND NOT EXISTS (SELECT 1 FROM wallet_ledger l
        WHERE l.withdrawal_id = r.id AND l.transaction_type='WITHDRAWAL')

    UNION ALL
    -- Duplicate deduction ledger entries
    SELECT jsonb_build_object('issue','Duplicate withdrawal deduction',
      'user_name', COALESCE(p.full_name,'—'),
      'user_id', COALESCE(m.member_code, left(l.user_id::text,8)),
      'reference','WD-'||left(l.withdrawal_id::text,8),
      'expected', 1, 'actual', COUNT(*), 'difference', COUNT(*)-1,
      'severity','critical','action','Reverse the extra deduction')
    FROM wallet_ledger l
    LEFT JOIN profiles p ON p.user_id = l.user_id
    LEFT JOIN mlm_members m ON m.user_id = l.user_id
    WHERE l.transaction_type='WITHDRAWAL' AND l.withdrawal_id IS NOT NULL
    GROUP BY l.withdrawal_id, l.user_id, p.full_name, m.member_code
    HAVING COUNT(*) > 1

    UNION ALL
    -- Paid but released back (money given twice)
    SELECT jsonb_build_object('issue','Paid withdrawal was also released back to wallet',
      'user_name', COALESCE(p.full_name,'—'),
      'user_id', COALESCE(m.member_code, left(r.user_id::text,8)),
      'reference','WD-'||left(r.id::text,8),
      'expected', 0, 'actual', r.amount, 'difference', r.amount,
      'severity','critical','action','Re-deduct the released amount')
    FROM withdrawal_requests r
    LEFT JOIN profiles p ON p.user_id = r.user_id
    LEFT JOIN mlm_members m ON m.user_id = r.user_id
    WHERE r.status='paid' AND r.wallet_released = true

    UNION ALL
    -- Failed/rejected still holding money
    SELECT jsonb_build_object('issue','Failed/rejected withdrawal still holding wallet funds',
      'user_name', COALESCE(p.full_name,'—'),
      'user_id', COALESCE(m.member_code, left(r.user_id::text,8)),
      'reference','WD-'||left(r.id::text,8),
      'expected', 0, 'actual', r.amount, 'difference', r.amount,
      'severity','warning','action','Release hold back to wallet')
    FROM withdrawal_requests r
    LEFT JOIN profiles p ON p.user_id = r.user_id
    LEFT JOIN mlm_members m ON m.user_id = r.user_id
    WHERE r.status IN ('failed','rejected','cancelled')
      AND r.wallet_deducted = true AND r.wallet_released = false

    UNION ALL
    -- Commission credited but wallet not reflecting earnings
    SELECT jsonb_build_object('issue','Commission created but wallet not credited',
      'user_name', COALESCE(p.full_name,'—'),
      'user_id', COALESCE(m.member_code, left(i.user_id::text,8)),
      'reference', NULL,
      'expected', i.total, 'actual', COALESCE(w.total_earned,0),
      'difference', ROUND(i.total - COALESCE(w.total_earned,0),2),
      'severity','warning','action','Run wallet recalculation for this user')
    FROM (SELECT user_id, SUM(amount) AS total FROM mlm_income
          WHERE status='credited' GROUP BY user_id) i
    LEFT JOIN wallets w ON w.user_id = i.user_id
    LEFT JOIN profiles p ON p.user_id = i.user_id
    LEFT JOIN mlm_members m ON m.user_id = i.user_id
    WHERE ABS(i.total - COALESCE(w.total_earned,0)) > 0.01
  ) t;

  RETURN jsonb_build_object('issues', v, 'checked_at', now());
END $$;

-- Admin utility: recalc every wallet (idempotent, derived)
CREATE OR REPLACE FUNCTION public.admin_recalc_all_main_wallets()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; n int := 0;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  FOR r IN SELECT DISTINCT user_id FROM (
      SELECT user_id FROM wallets UNION SELECT user_id FROM mlm_income
      UNION SELECT user_id FROM withdrawal_requests) s LOOP
    PERFORM recalc_main_wallet(r.user_id);
    n := n + 1;
  END LOOP;
  RETURN jsonb_build_object('recalculated', n);
END $$;

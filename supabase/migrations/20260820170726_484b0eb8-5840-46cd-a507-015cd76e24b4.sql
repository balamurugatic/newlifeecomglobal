-- 1. Idempotency flag for payout refunds
ALTER TABLE public.payout_requests
  ADD COLUMN IF NOT EXISTS wallet_refunded boolean NOT NULL DEFAULT false;

-- 2. Canonical wallet recalculation: derived from credited income and approved withdrawals
CREATE OR REPLACE FUNCTION public.recalc_main_wallet(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_earned numeric := 0;
  v_withdrawn numeric := 0;
  v_balance numeric := 0;
BEGIN
  SELECT COALESCE(SUM(amount),0) INTO v_earned
    FROM mlm_income WHERE user_id = p_user_id AND status = 'credited';

  SELECT COALESCE((SELECT SUM(amount) FROM withdrawal_requests
                    WHERE user_id = p_user_id AND status IN ('approved','paid')),0)
       + COALESCE((SELECT SUM(amount) FROM payout_requests
                    WHERE user_id = p_user_id AND status IN ('paid','processing')),0)
    INTO v_withdrawn;

  v_balance := GREATEST(v_earned - v_withdrawn, 0);

  INSERT INTO wallets(user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
  UPDATE wallets SET
    total_earned = v_earned,
    total_withdrawn = v_withdrawn,
    balance = v_balance,
    updated_at = now()
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object('user_id',p_user_id,'total_earned',v_earned,
    'total_withdrawn',v_withdrawn,'balance',v_balance);
END $$;

REVOKE ALL ON FUNCTION public.recalc_main_wallet(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recalc_main_wallet(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_recalc_all_main_wallets()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count int := 0; r record;
BEGIN
  IF NOT (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role)
          OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  FOR r IN SELECT user_id FROM wallets LOOP
    PERFORM recalc_main_wallet(r.user_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN jsonb_build_object('wallets_recalculated', v_count);
END $$;

REVOKE ALL ON FUNCTION public.admin_recalc_all_main_wallets() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_recalc_all_main_wallets() TO authenticated, service_role;

-- 3. Atomic, single-shot admin action for manual withdrawal requests
CREATE OR REPLACE FUNCTION public.admin_process_withdrawal(
  p_request_id uuid, p_status text, p_notes text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r withdrawal_requests%ROWTYPE; v_bal numeric;
BEGIN
  IF NOT (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_status NOT IN ('approved','paid','rejected') THEN
    RAISE EXCEPTION 'Invalid status: %', p_status;
  END IF;

  SELECT * INTO r FROM withdrawal_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF r.status <> 'pending' THEN
    RETURN jsonb_build_object('skipped','already_processed','status',r.status);
  END IF;

  IF p_status IN ('approved','paid') THEN
    INSERT INTO wallets(user_id) VALUES (r.user_id) ON CONFLICT (user_id) DO NOTHING;
    SELECT balance INTO v_bal FROM wallets WHERE user_id = r.user_id FOR UPDATE;
    IF COALESCE(v_bal,0) < r.amount THEN
      RAISE EXCEPTION 'Insufficient wallet balance: available %, requested %', COALESCE(v_bal,0), r.amount;
    END IF;
    UPDATE wallets SET
      balance = balance - r.amount,
      total_withdrawn = COALESCE(total_withdrawn,0) + r.amount,
      updated_at = now()
    WHERE user_id = r.user_id;
  END IF;

  UPDATE withdrawal_requests SET
    status = p_status,
    admin_notes = COALESCE(p_notes, admin_notes),
    processed_at = now(),
    processed_by = auth.uid()
  WHERE id = p_request_id;

  RETURN jsonb_build_object('status',p_status,'amount',r.amount,'user_id',r.user_id);
END $$;

REVOKE ALL ON FUNCTION public.admin_process_withdrawal(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_process_withdrawal(uuid, text, text) TO authenticated, service_role;

-- 4. Mark historical failed payouts as already refunded so they can never refund again,
--    then rebuild every wallet from actual credited earnings.
UPDATE public.payout_requests SET wallet_refunded = true WHERE status IN ('failed','rejected');

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT user_id FROM public.wallets LOOP
    PERFORM public.recalc_main_wallet(r.user_id);
  END LOOP;
END $$;
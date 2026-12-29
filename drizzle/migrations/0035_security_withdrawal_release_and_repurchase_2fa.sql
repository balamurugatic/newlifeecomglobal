CREATE OR REPLACE FUNCTION public.admin_process_withdrawal(p_request_id uuid, p_status text, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  -- Once the held amount has gone back to the wallet the request is closed for payout:
  -- it can only be rejected, cancelled or left failed. A new request is needed to pay.
  IF r.wallet_released = true AND p_status IN ('processing','approved','paid') THEN
    RETURN jsonb_build_object('skipped','hold_released','status',r.status);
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
END $function$;

CREATE OR REPLACE FUNCTION public.admin_release_withdrawal_hold(p_request_id uuid, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  -- Only a failed payout can be released here; other states release through reject/cancel.
  IF r.status <> 'failed' THEN
    RAISE EXCEPTION 'Only a failed withdrawal can be released (current status: %)', r.status;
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
END $function$;

CREATE OR REPLACE FUNCTION public.admin_adjust_repurchase_wallet(p_user_id uuid, p_amount numeric, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_admin uuid := auth.uid(); v_new_balance numeric;
BEGIN
  IF NOT has_role(v_admin, 'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF NOT public.admin_2fa_satisfied() THEN RAISE EXCEPTION 'Admin two-factor verification required' USING ERRCODE='42501'; END IF;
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

REVOKE EXECUTE ON FUNCTION public.admin_process_withdrawal(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_release_withdrawal_hold(uuid, text) FROM PUBLIC, anon;

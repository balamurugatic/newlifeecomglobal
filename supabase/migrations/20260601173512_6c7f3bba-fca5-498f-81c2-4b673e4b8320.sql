
-- Per-product affiliate sharing system

-- 1. Extend products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS customer_price numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS affiliate_percent numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS affiliate_enabled boolean NOT NULL DEFAULT true;

-- 2. Extend orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS affiliate_user_id uuid,
  ADD COLUMN IF NOT EXISTS affiliate_member_code text,
  ADD COLUMN IF NOT EXISTS affiliate_commission numeric NOT NULL DEFAULT 0;

-- 3. Affiliate wallets
CREATE TABLE IF NOT EXISTS public.affiliate_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  balance numeric NOT NULL DEFAULT 0,
  total_earned numeric NOT NULL DEFAULT 0,
  total_transferred numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_wallets TO authenticated;
GRANT ALL ON public.affiliate_wallets TO service_role;
ALTER TABLE public.affiliate_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own affiliate wallet" ON public.affiliate_wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage affiliate wallets" ON public.affiliate_wallets FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

-- 4. Affiliate wallet transactions
CREATE TABLE IF NOT EXISTS public.affiliate_wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  order_id uuid,
  product_snapshot jsonb,
  amount numeric NOT NULL DEFAULT 0,
  direction text NOT NULL DEFAULT 'credit',
  description text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_aff_txn_credit_per_order ON public.affiliate_wallet_transactions(order_id) WHERE direction = 'credit';
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_wallet_transactions TO authenticated;
GRANT ALL ON public.affiliate_wallet_transactions TO service_role;
ALTER TABLE public.affiliate_wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own affiliate txns" ON public.affiliate_wallet_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage affiliate txns" ON public.affiliate_wallet_transactions FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

-- 5. Affiliate settings (singleton)
CREATE TABLE IF NOT EXISTS public.affiliate_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enabled boolean NOT NULL DEFAULT true,
  default_percent numeric NOT NULL DEFAULT 5,
  min_transfer numeric NOT NULL DEFAULT 100,
  cookie_days integer NOT NULL DEFAULT 30,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.affiliate_settings TO authenticated, anon;
GRANT ALL ON public.affiliate_settings TO service_role;
ALTER TABLE public.affiliate_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone read affiliate settings" ON public.affiliate_settings FOR SELECT USING (true);
CREATE POLICY "Admins manage affiliate settings" ON public.affiliate_settings FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

INSERT INTO public.affiliate_settings (enabled, default_percent, min_transfer, cookie_days)
SELECT true, 5, 100, 30
WHERE NOT EXISTS (SELECT 1 FROM public.affiliate_settings);

-- 6. Functions
CREATE OR REPLACE FUNCTION public.ensure_affiliate_wallet(p_user_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM affiliate_wallets WHERE user_id = p_user_id;
  IF v_id IS NULL THEN
    INSERT INTO affiliate_wallets(user_id) VALUES (p_user_id) RETURNING id INTO v_id;
  END IF;
  RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.credit_order_affiliate(p_order_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o orders%ROWTYPE;
  s affiliate_settings%ROWTYPE;
  total_comm numeric := 0;
  snap jsonb := '[]'::jsonb;
  rec record;
BEGIN
  SELECT * INTO o FROM orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('skipped','no_order'); END IF;
  IF o.payment_status <> 'paid' THEN RETURN jsonb_build_object('skipped','not_paid'); END IF;
  IF o.affiliate_user_id IS NULL THEN RETURN jsonb_build_object('skipped','no_affiliate'); END IF;
  IF o.affiliate_commission > 0 THEN RETURN jsonb_build_object('skipped','already_credited'); END IF;
  IF o.user_id IS NOT NULL AND o.user_id = o.affiliate_user_id THEN
    RETURN jsonb_build_object('skipped','self_purchase');
  END IF;

  SELECT * INTO s FROM affiliate_settings ORDER BY updated_at DESC LIMIT 1;
  IF NOT FOUND OR NOT s.enabled THEN RETURN jsonb_build_object('skipped','disabled'); END IF;

  FOR rec IN
    SELECT oi.product_id, oi.product_name, oi.line_total,
           COALESCE(p.affiliate_percent, 0) AS pct,
           COALESCE(p.affiliate_enabled, true) AS enabled
    FROM order_items oi
    LEFT JOIN products p ON p.id = oi.product_id
    WHERE oi.order_id = p_order_id
  LOOP
    IF rec.enabled AND rec.pct > 0 THEN
      total_comm := total_comm + ROUND(rec.line_total * rec.pct / 100.0, 2);
      snap := snap || jsonb_build_object(
        'product_id', rec.product_id, 'product_name', rec.product_name,
        'line_total', rec.line_total, 'percent', rec.pct
      );
    END IF;
  END LOOP;

  IF total_comm <= 0 THEN RETURN jsonb_build_object('skipped','zero_commission'); END IF;

  PERFORM ensure_affiliate_wallet(o.affiliate_user_id);

  BEGIN
    INSERT INTO affiliate_wallet_transactions(user_id, order_id, product_snapshot, amount, direction, description)
    VALUES (o.affiliate_user_id, p_order_id, snap, total_comm, 'credit',
            'Product affiliate commission for order ' || o.order_number);
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('skipped','duplicate');
  END;

  UPDATE affiliate_wallets
     SET balance = balance + total_comm,
         total_earned = total_earned + total_comm,
         updated_at = now()
   WHERE user_id = o.affiliate_user_id;

  UPDATE orders SET affiliate_commission = total_comm WHERE id = p_order_id;

  RETURN jsonb_build_object('credited', true, 'amount', total_comm, 'user_id', o.affiliate_user_id);
END; $$;

-- 7. Transfer to main wallet
CREATE OR REPLACE FUNCTION public.transfer_affiliate_to_main(p_amount numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid(); v_bal numeric;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;

  SELECT balance INTO v_bal FROM affiliate_wallets WHERE user_id = v_user FOR UPDATE;
  IF v_bal IS NULL OR v_bal < p_amount THEN RAISE EXCEPTION 'Insufficient affiliate wallet balance'; END IF;

  UPDATE affiliate_wallets SET
    balance = balance - p_amount,
    total_transferred = total_transferred + p_amount,
    updated_at = now()
  WHERE user_id = v_user;

  INSERT INTO affiliate_wallet_transactions(user_id, amount, direction, description, created_by)
    VALUES (v_user, p_amount, 'debit', 'Transferred to main wallet', v_user);

  INSERT INTO wallets(user_id) VALUES (v_user) ON CONFLICT (user_id) DO NOTHING;
  UPDATE wallets SET
    balance = balance + p_amount,
    total_earned = total_earned + p_amount,
    updated_at = now()
  WHERE user_id = v_user;

  RETURN jsonb_build_object('success', true, 'transferred', p_amount);
END; $$;

-- 8. Admin adjustment
CREATE OR REPLACE FUNCTION public.admin_adjust_affiliate_wallet(p_user_id uuid, p_amount numeric, p_note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid := auth.uid(); v_bal numeric;
BEGIN
  IF NOT has_role(v_admin,'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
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
END; $$;

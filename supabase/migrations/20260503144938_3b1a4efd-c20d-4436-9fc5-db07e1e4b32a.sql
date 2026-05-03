
-- 1. repurchase_wallets
CREATE TABLE public.repurchase_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  balance numeric NOT NULL DEFAULT 0,
  total_credited numeric NOT NULL DEFAULT 0,
  total_spent numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.repurchase_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own repurchase wallet" ON public.repurchase_wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage all repurchase wallets" ON public.repurchase_wallets FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

-- 2. transactions
CREATE TABLE public.repurchase_wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  direction text NOT NULL CHECK (direction IN ('credit','debit')),
  amount numeric NOT NULL CHECK (amount > 0),
  source text NOT NULL,
  reference_id uuid,
  description text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_rpw_txn_user ON public.repurchase_wallet_transactions(user_id, created_at DESC);
ALTER TABLE public.repurchase_wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own repurchase txns" ON public.repurchase_wallet_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage all repurchase txns" ON public.repurchase_wallet_transactions FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

-- 3. settings
CREATE TABLE public.repurchase_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enabled boolean NOT NULL DEFAULT true,
  auto_credit_percent numeric NOT NULL DEFAULT 10,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.repurchase_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone read repurchase settings" ON public.repurchase_settings FOR SELECT USING (true);
CREATE POLICY "Admins manage repurchase settings" ON public.repurchase_settings FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));
INSERT INTO public.repurchase_settings (enabled, auto_credit_percent) VALUES (true, 10);

-- 4. orders new columns
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS repurchase_used numeric NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS razorpay_amount numeric NOT NULL DEFAULT 0;

-- 5. helper functions
CREATE OR REPLACE FUNCTION public.ensure_repurchase_wallet(p_user_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM repurchase_wallets WHERE user_id = p_user_id;
  IF v_id IS NULL THEN
    INSERT INTO repurchase_wallets(user_id) VALUES (p_user_id) RETURNING id INTO v_id;
  END IF;
  RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_adjust_repurchase_wallet(p_user_id uuid, p_amount numeric, p_note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid := auth.uid(); v_new_balance numeric;
BEGIN
  IF NOT has_role(v_admin, 'admin'::app_role) THEN RAISE EXCEPTION 'Not authorized'; END IF;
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
END; $$;

CREATE OR REPLACE FUNCTION public.apply_repurchase_to_order(p_order_id uuid, p_amount numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid; v_bal numeric;
BEGIN
  SELECT user_id INTO v_user FROM orders WHERE id = p_order_id;
  IF v_user IS NULL THEN RAISE EXCEPTION 'Order has no user'; END IF;
  IF p_amount <= 0 THEN RETURN jsonb_build_object('applied', 0); END IF;

  PERFORM ensure_repurchase_wallet(v_user);
  SELECT balance INTO v_bal FROM repurchase_wallets WHERE user_id = v_user FOR UPDATE;
  IF v_bal < p_amount THEN RAISE EXCEPTION 'Insufficient repurchase balance'; END IF;

  UPDATE repurchase_wallets SET balance = balance - p_amount, total_spent = total_spent + p_amount, updated_at = now() WHERE user_id = v_user;
  INSERT INTO repurchase_wallet_transactions(user_id, direction, amount, source, reference_id, description)
    VALUES (v_user, 'debit', p_amount, 'order', p_order_id, 'Used for order ' || (SELECT order_number FROM orders WHERE id = p_order_id));
  RETURN jsonb_build_object('applied', p_amount);
END; $$;

-- 6. auto-credit trigger on mlm_income
CREATE OR REPLACE FUNCTION public.trg_auto_credit_repurchase()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pct numeric; v_enabled boolean; v_credit numeric;
BEGIN
  IF NEW.status <> 'credited' OR NEW.amount <= 0 THEN RETURN NEW; END IF;
  SELECT enabled, auto_credit_percent INTO v_enabled, v_pct FROM repurchase_settings ORDER BY updated_at DESC LIMIT 1;
  IF NOT COALESCE(v_enabled,false) OR COALESCE(v_pct,0) <= 0 THEN RETURN NEW; END IF;

  v_credit := ROUND(NEW.amount * v_pct / 100.0, 2);
  IF v_credit <= 0 THEN RETURN NEW; END IF;

  PERFORM ensure_repurchase_wallet(NEW.user_id);
  UPDATE repurchase_wallets SET balance = balance + v_credit, total_credited = total_credited + v_credit, updated_at = now() WHERE user_id = NEW.user_id;
  INSERT INTO repurchase_wallet_transactions(user_id, direction, amount, source, reference_id, description)
    VALUES (NEW.user_id, 'credit', v_credit, 'mlm_income', NEW.id, v_pct || '% of ' || NEW.type || ' income (₹' || NEW.amount || ')');
  RETURN NEW;
END; $$;

CREATE TRIGGER trg_mlm_income_repurchase_credit
AFTER INSERT ON public.mlm_income
FOR EACH ROW EXECUTE FUNCTION public.trg_auto_credit_repurchase();

CREATE TRIGGER trg_repurchase_wallets_updated_at
BEFORE UPDATE ON public.repurchase_wallets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

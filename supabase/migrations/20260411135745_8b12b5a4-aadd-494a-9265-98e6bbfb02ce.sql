
-- MLM Members - Binary Tree Structure
CREATE TABLE public.mlm_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  sponsor_id UUID REFERENCES public.mlm_members(id),
  placement_parent_id UUID REFERENCES public.mlm_members(id),
  position TEXT CHECK (position IN ('left', 'right')),
  left_bv NUMERIC NOT NULL DEFAULT 0,
  right_bv NUMERIC NOT NULL DEFAULT 0,
  total_left_bv NUMERIC NOT NULL DEFAULT 0,
  total_right_bv NUMERIC NOT NULL DEFAULT 0,
  rank TEXT NOT NULL DEFAULT 'Starter',
  status TEXT NOT NULL DEFAULT 'active',
  join_package TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.mlm_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own mlm data" ON public.mlm_members FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can view their downline" ON public.mlm_members FOR SELECT USING (true);
CREATE POLICY "Admins can manage all mlm members" ON public.mlm_members FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can insert own mlm record" ON public.mlm_members FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own mlm record" ON public.mlm_members FOR UPDATE USING (auth.uid() = user_id);

CREATE TRIGGER update_mlm_members_updated_at BEFORE UPDATE ON public.mlm_members FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- MLM Income Transactions
CREATE TABLE public.mlm_income (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('direct_referral', 'binary_matching', 'repurchase')),
  amount NUMERIC NOT NULL DEFAULT 0,
  from_user_id UUID,
  from_order_id UUID,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'credited',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.mlm_income ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own income" ON public.mlm_income FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all income" ON public.mlm_income FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "System can insert income" ON public.mlm_income FOR INSERT WITH CHECK (true);

-- Wallets
CREATE TABLE public.wallets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  balance NUMERIC NOT NULL DEFAULT 0,
  total_earned NUMERIC NOT NULL DEFAULT 0,
  total_withdrawn NUMERIC NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own wallet" ON public.wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own wallet" ON public.wallets FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all wallets" ON public.wallets FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "System can insert wallet" ON public.wallets FOR INSERT WITH CHECK (true);

-- Withdrawal Requests
CREATE TABLE public.withdrawal_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  amount NUMERIC NOT NULL,
  bank_name TEXT,
  account_number TEXT,
  ifsc_code TEXT,
  upi_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  admin_notes TEXT,
  processed_at TIMESTAMPTZ,
  processed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own withdrawals" ON public.withdrawal_requests FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create withdrawal" ON public.withdrawal_requests FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage all withdrawals" ON public.withdrawal_requests FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- User Orders
CREATE TABLE public.user_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  order_number TEXT NOT NULL UNIQUE,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  gst_amount NUMERIC NOT NULL DEFAULT 0,
  shipping_charge NUMERIC NOT NULL DEFAULT 0,
  total NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  payment_method TEXT DEFAULT 'upi',
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  shipping_name TEXT,
  shipping_mobile TEXT,
  shipping_address TEXT,
  shipping_city TEXT,
  shipping_state TEXT,
  shipping_pincode TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own orders" ON public.user_orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create orders" ON public.user_orders FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage all orders" ON public.user_orders FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_user_orders_updated_at BEFORE UPDATE ON public.user_orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Order number sequence
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1001;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT
LANGUAGE sql
SET search_path = public
AS $$
  SELECT 'ORD-' || TO_CHAR(CURRENT_DATE, 'YYMM') || '-' || LPAD(nextval('order_number_seq')::text, 4, '0')
$$;

-- User Order Items
CREATE TABLE public.user_order_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.user_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  price NUMERIC NOT NULL DEFAULT 0,
  amount NUMERIC NOT NULL DEFAULT 0,
  bv NUMERIC NOT NULL DEFAULT 0
);

ALTER TABLE public.user_order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own order items" ON public.user_order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.user_orders WHERE id = order_id AND user_id = auth.uid())
);
CREATE POLICY "Users can create order items" ON public.user_order_items FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.user_orders WHERE id = order_id AND user_id = auth.uid())
);
CREATE POLICY "Admins can manage all order items" ON public.user_order_items FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- MLM Settings (commission config)
CREATE TABLE public.mlm_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.mlm_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read mlm settings" ON public.mlm_settings FOR SELECT USING (true);
CREATE POLICY "Admins can manage mlm settings" ON public.mlm_settings FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Insert default MLM settings
INSERT INTO public.mlm_settings (setting_key, setting_value, description) VALUES
  ('direct_referral_percent', '10', 'Direct referral bonus percentage on sponsor purchase'),
  ('binary_matching_percent', '10', 'Binary matching bonus percentage on weaker leg BV'),
  ('binary_cap_ratio', '1:1', 'Binary matching cap ratio (strong:weak)'),
  ('repurchase_percent', '5', 'Repurchase income percentage from team orders'),
  ('min_withdrawal', '500', 'Minimum withdrawal amount in INR'),
  ('tds_percent', '5', 'TDS deduction percentage on withdrawals'),
  ('admin_charge_percent', '10', 'Admin/service charge on income');

-- Auto-create wallet on new user signup - update handle_new_user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, mobile)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), COALESCE(NEW.raw_user_meta_data->>'mobile', ''));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.wallets (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$;

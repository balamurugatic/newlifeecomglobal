
-- =============================================
-- 1. MLM PACKAGES
-- =============================================
CREATE TABLE public.mlm_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  image_url text,
  description text,
  amount numeric NOT NULL DEFAULT 0,
  pv numeric NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mlm_packages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mlm_packages TO authenticated;
GRANT ALL ON public.mlm_packages TO service_role;
ALTER TABLE public.mlm_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone view active packages" ON public.mlm_packages FOR SELECT USING (active = true OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins manage packages" ON public.mlm_packages FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- 2. PACKAGE PRODUCTS
-- =============================================
CREATE TABLE public.mlm_package_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.mlm_packages(id) ON DELETE CASCADE,
  product_id uuid,
  product_name text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mlm_package_products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mlm_package_products TO authenticated;
GRANT ALL ON public.mlm_package_products TO service_role;
ALTER TABLE public.mlm_package_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone view package products" ON public.mlm_package_products FOR SELECT USING (true);
CREATE POLICY "Admins manage package products" ON public.mlm_package_products FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- 3. PACKAGE PURCHASES
-- =============================================
CREATE TABLE public.mlm_package_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  package_id uuid REFERENCES public.mlm_packages(id),
  package_name text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  pv numeric NOT NULL DEFAULT 0,
  payment_status text NOT NULL DEFAULT 'pending',
  payment_method text,
  reference_id text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mlm_package_purchases TO authenticated;
GRANT ALL ON public.mlm_package_purchases TO service_role;
ALTER TABLE public.mlm_package_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own purchases" ON public.mlm_package_purchases FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own purchases" ON public.mlm_package_purchases FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins manage purchases" ON public.mlm_package_purchases FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- 4. POSITIONS (RANKS)
-- =============================================
CREATE TABLE public.mlm_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  pair_count integer NOT NULL DEFAULT 0,
  required_self_pv numeric NOT NULL DEFAULT 0,
  required_team_pv numeric NOT NULL DEFAULT 0,
  reward numeric NOT NULL DEFAULT 0,
  reward_description text,
  is_top_position boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mlm_positions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mlm_positions TO authenticated;
GRANT ALL ON public.mlm_positions TO service_role;
ALTER TABLE public.mlm_positions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone view positions" ON public.mlm_positions FOR SELECT USING (true);
CREATE POLICY "Admins manage positions" ON public.mlm_positions FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- 5. POSITION HISTORY (AUTO RANK UPGRADE LOG)
-- =============================================
CREATE TABLE public.mlm_position_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  from_position text,
  to_position text NOT NULL,
  pair_count integer NOT NULL DEFAULT 0,
  reward_paid numeric NOT NULL DEFAULT 0,
  notes text,
  upgraded_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.mlm_position_history TO authenticated;
GRANT ALL ON public.mlm_position_history TO service_role;
ALTER TABLE public.mlm_position_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own position history" ON public.mlm_position_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage position history" ON public.mlm_position_history FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- 6. COMMISSION SETTINGS (single-row)
-- =============================================
CREATE TABLE public.mlm_commission_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  min_withdrawal numeric NOT NULL DEFAULT 500,
  admin_charge_percent numeric NOT NULL DEFAULT 10,
  tds_percent numeric NOT NULL DEFAULT 5,
  delivery_charge numeric NOT NULL DEFAULT 0,
  binary_capping_type text NOT NULL DEFAULT 'daily',
  binary_ceiling_pair integer NOT NULL DEFAULT 50,
  daily_cap_amount numeric NOT NULL DEFAULT 5000,
  weekly_cap_amount numeric NOT NULL DEFAULT 25000,
  monthly_cap_amount numeric NOT NULL DEFAULT 100000,
  repurchase_deduct_percent numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mlm_commission_settings TO authenticated;
GRANT ALL ON public.mlm_commission_settings TO service_role;
ALTER TABLE public.mlm_commission_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth read commission settings" ON public.mlm_commission_settings FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage commission settings" ON public.mlm_commission_settings FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- 7. PAIR MATCHING SLABS
-- =============================================
CREATE TABLE public.mlm_pair_matching_slabs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matching_pv numeric NOT NULL,
  pair_income numeric NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (matching_pv)
);
GRANT SELECT ON public.mlm_pair_matching_slabs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mlm_pair_matching_slabs TO authenticated;
GRANT ALL ON public.mlm_pair_matching_slabs TO service_role;
ALTER TABLE public.mlm_pair_matching_slabs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone view slabs" ON public.mlm_pair_matching_slabs FOR SELECT USING (true);
CREATE POLICY "Admins manage slabs" ON public.mlm_pair_matching_slabs FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- 8. MATCHING INCOME LOGS
-- =============================================
CREATE TABLE public.mlm_matching_income_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pairs_matched integer NOT NULL DEFAULT 0,
  matching_pv numeric NOT NULL DEFAULT 0,
  slab_id uuid REFERENCES public.mlm_pair_matching_slabs(id),
  gross_amount numeric NOT NULL DEFAULT 0,
  admin_charge numeric NOT NULL DEFAULT 0,
  tds_amount numeric NOT NULL DEFAULT 0,
  net_amount numeric NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.mlm_matching_income_logs TO authenticated;
GRANT ALL ON public.mlm_matching_income_logs TO service_role;
ALTER TABLE public.mlm_matching_income_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own income logs" ON public.mlm_matching_income_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage income logs" ON public.mlm_matching_income_logs FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- 9. WITHDRAWAL SETTINGS (single-row)
-- =============================================
CREATE TABLE public.mlm_withdrawal_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  min_amount numeric NOT NULL DEFAULT 500,
  max_amount numeric NOT NULL DEFAULT 100000,
  processing_days integer NOT NULL DEFAULT 7,
  allowed_days text NOT NULL DEFAULT 'mon,tue,wed,thu,fri',
  is_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mlm_withdrawal_settings TO authenticated;
GRANT ALL ON public.mlm_withdrawal_settings TO service_role;
ALTER TABLE public.mlm_withdrawal_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth read withdrawal settings" ON public.mlm_withdrawal_settings FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage withdrawal settings" ON public.mlm_withdrawal_settings FOR ALL USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- =============================================
-- updated_at triggers
-- =============================================
CREATE TRIGGER trg_mlm_packages_updated BEFORE UPDATE ON public.mlm_packages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_mlm_positions_updated BEFORE UPDATE ON public.mlm_positions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_mlm_slabs_updated BEFORE UPDATE ON public.mlm_pair_matching_slabs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================
-- SEED DATA from existing mlm_settings
-- =============================================
INSERT INTO public.mlm_commission_settings (
  min_withdrawal, admin_charge_percent, tds_percent, delivery_charge,
  binary_capping_type, binary_ceiling_pair,
  daily_cap_amount, weekly_cap_amount, monthly_cap_amount,
  repurchase_deduct_percent
)
SELECT
  COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='min_withdrawal'), 500),
  COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='admin_charge_percent'), 10),
  COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='tds_percent'), 5),
  0,
  'daily',
  50,
  COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='daily_cap'), 5000),
  COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='weekly_cap'), 25000),
  100000,
  COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='binary_repurchase_deduct_percent'), 0);

INSERT INTO public.mlm_withdrawal_settings (min_amount) VALUES (
  COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='min_withdrawal'), 500)
);

-- Seed slabs from existing match_income and BV settings
INSERT INTO public.mlm_pair_matching_slabs (matching_pv, pair_income, sort_order) VALUES
  (50, 500, 1),
  (70, 700, 2),
  (100, 1000, 3),
  (200, 2000, 4),
  (500, 5000, 5)
ON CONFLICT (matching_pv) DO NOTHING;

-- Seed positions
INSERT INTO public.mlm_positions (name, pair_count, reward, is_top_position, sort_order) VALUES
  ('BDO', 1, 0, false, 1),
  ('Junior Sales Manager', 5, 0, false, 2),
  ('Assistant Sales Manager', 10, 0, false, 3),
  ('Area Manager', 25, 0, false, 4),
  ('Regional Manager', 50, 0, false, 5),
  ('General Manager', 75, 0, false, 6),
  ('CEO', 100, 0, true, 7)
ON CONFLICT (name) DO NOTHING;

-- Seed starter packages from mlm_settings BV values
INSERT INTO public.mlm_packages (name, amount, pv, description, sort_order) VALUES
  ('Starter Package', 4999, COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='bv_4999'), 50), 'Entry-level package', 1),
  ('Gold Package', 9999, COALESCE((SELECT setting_value::numeric FROM mlm_settings WHERE setting_key='bv_9999'), 100), 'Premium package', 2);


ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_repurchase boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS is_repurchase boolean NOT NULL DEFAULT false;

ALTER TABLE public.mlm_members
  ADD COLUMN IF NOT EXISTS repurchase_left_pv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS repurchase_right_pv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cf_repurchase_left_pv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cf_repurchase_right_pv numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS repurchase_daily_income numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS repurchase_weekly_income numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_repurchase_income_date date,
  ADD COLUMN IF NOT EXISTS last_repurchase_income_week text,
  ADD COLUMN IF NOT EXISTS today_repurchase_pairs integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_repurchase_pairs integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.repurchase_matching_slabs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matching_pv numeric NOT NULL,
  pair_income numeric NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.repurchase_matching_slabs TO anon, authenticated;
GRANT ALL ON public.repurchase_matching_slabs TO service_role;
ALTER TABLE public.repurchase_matching_slabs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rms_view" ON public.repurchase_matching_slabs FOR SELECT USING (true);
CREATE POLICY "rms_admin" ON public.repurchase_matching_slabs FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

CREATE TABLE IF NOT EXISTS public.repurchase_commission_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enabled boolean NOT NULL DEFAULT true,
  binary_capping_type text NOT NULL DEFAULT 'daily',
  daily_cap_amount numeric NOT NULL DEFAULT 5000,
  weekly_cap_amount numeric NOT NULL DEFAULT 25000,
  monthly_cap_amount numeric NOT NULL DEFAULT 100000,
  admin_charge_percent numeric NOT NULL DEFAULT 10,
  tds_percent numeric NOT NULL DEFAULT 5,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT ON public.repurchase_commission_settings TO authenticated;
GRANT ALL ON public.repurchase_commission_settings TO service_role;
ALTER TABLE public.repurchase_commission_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rcs_view" ON public.repurchase_commission_settings FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "rcs_admin" ON public.repurchase_commission_settings FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

CREATE TABLE IF NOT EXISTS public.repurchase_matching_income_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pairs_matched integer NOT NULL DEFAULT 0,
  matching_pv numeric NOT NULL DEFAULT 0,
  slab_id uuid,
  gross_amount numeric NOT NULL DEFAULT 0,
  admin_charge numeric NOT NULL DEFAULT 0,
  tds_amount numeric NOT NULL DEFAULT 0,
  net_amount numeric NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.repurchase_matching_income_logs TO authenticated;
GRANT ALL ON public.repurchase_matching_income_logs TO service_role;
ALTER TABLE public.repurchase_matching_income_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rmil_own" ON public.repurchase_matching_income_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "rmil_admin" ON public.repurchase_matching_income_logs FOR ALL USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));

INSERT INTO public.repurchase_commission_settings (enabled) SELECT true WHERE NOT EXISTS (SELECT 1 FROM public.repurchase_commission_settings);
INSERT INTO public.repurchase_matching_slabs (matching_pv, pair_income, sort_order) SELECT 50, 500, 1 WHERE NOT EXISTS (SELECT 1 FROM public.repurchase_matching_slabs);


-- =========================================================================
-- PHASE 1: PACKAGE MASTER UNIFICATION
-- =========================================================================

-- 1. Add SKU + Brand to products (dp_price already exists as distributor_price)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS brand text;

-- 2. Category enum
DO $$ BEGIN
  CREATE TYPE public.package_category AS ENUM (
    'health_care','personal_care','garments','grocery','wellness','beauty','other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Packages master
CREATE TABLE IF NOT EXISTS public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category public.package_category NOT NULL DEFAULT 'other',
  image_url text,
  description text,
  total_pv numeric NOT NULL DEFAULT 0,
  total_mrp numeric NOT NULL DEFAULT 0,
  total_dp numeric NOT NULL DEFAULT 0,
  gst_percent numeric NOT NULL DEFAULT 18,
  gst_amount numeric NOT NULL DEFAULT 0,
  invoice_amount numeric NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  legacy_mlm_package_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.packages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.packages TO authenticated;
GRANT ALL ON public.packages TO service_role;

ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone view active packages" ON public.packages;
CREATE POLICY "Anyone view active packages" ON public.packages
  FOR SELECT USING (active = true OR public.has_role(auth.uid(),'admin'::app_role));

DROP POLICY IF EXISTS "Admins manage packages" ON public.packages;
CREATE POLICY "Admins manage packages" ON public.packages
  FOR ALL USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

DROP TRIGGER IF EXISTS trg_packages_updated ON public.packages;
CREATE TRIGGER trg_packages_updated BEFORE UPDATE ON public.packages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Package items
CREATE TABLE IF NOT EXISTS public.package_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  hsn_code text,
  quantity numeric NOT NULL DEFAULT 1,
  unit_mrp numeric NOT NULL DEFAULT 0,
  unit_dp numeric NOT NULL DEFAULT 0,
  unit_pv numeric NOT NULL DEFAULT 0,
  gst_percent numeric NOT NULL DEFAULT 18,
  gst_amount numeric NOT NULL DEFAULT 0,
  line_total numeric NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_package_items_package ON public.package_items(package_id);

GRANT SELECT ON public.package_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.package_items TO authenticated;
GRANT ALL ON public.package_items TO service_role;

ALTER TABLE public.package_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone view package items" ON public.package_items;
CREATE POLICY "Anyone view package items" ON public.package_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.packages p
             WHERE p.id = package_items.package_id
               AND (p.active = true OR public.has_role(auth.uid(),'admin'::app_role)))
  );

DROP POLICY IF EXISTS "Admins manage package items" ON public.package_items;
CREATE POLICY "Admins manage package items" ON public.package_items
  FOR ALL USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

-- 5. Auto-recalc trigger for package totals
CREATE OR REPLACE FUNCTION public.recalc_package_totals()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pkg uuid;
BEGIN
  v_pkg := COALESCE(NEW.package_id, OLD.package_id);
  IF v_pkg IS NULL THEN RETURN NULL; END IF;

  -- refresh line-level GST/total for the changed row
  IF TG_OP <> 'DELETE' THEN
    NEW.gst_amount := ROUND( (NEW.unit_dp * NEW.quantity) * COALESCE(NEW.gst_percent,0) / 100.0, 2);
    NEW.line_total := ROUND( (NEW.unit_dp * NEW.quantity) + NEW.gst_amount, 2);
  END IF;

  UPDATE public.packages p SET
    total_mrp = COALESCE((SELECT SUM(unit_mrp * quantity) FROM public.package_items WHERE package_id = v_pkg),0),
    total_dp  = COALESCE((SELECT SUM(unit_dp  * quantity) FROM public.package_items WHERE package_id = v_pkg),0),
    total_pv  = COALESCE((SELECT SUM(unit_pv  * quantity) FROM public.package_items WHERE package_id = v_pkg),0),
    gst_amount = COALESCE((SELECT SUM(gst_amount) FROM public.package_items WHERE package_id = v_pkg),0),
    invoice_amount = COALESCE((SELECT SUM(line_total) FROM public.package_items WHERE package_id = v_pkg),0),
    updated_at = now()
  WHERE p.id = v_pkg;

  RETURN COALESCE(NEW, OLD);
END $$;

DROP TRIGGER IF EXISTS trg_package_items_recalc_iu ON public.package_items;
CREATE TRIGGER trg_package_items_recalc_iu
  BEFORE INSERT OR UPDATE ON public.package_items
  FOR EACH ROW EXECUTE FUNCTION public.recalc_package_totals();

DROP TRIGGER IF EXISTS trg_package_items_recalc_d ON public.package_items;
CREATE TRIGGER trg_package_items_recalc_d
  AFTER DELETE ON public.package_items
  FOR EACH ROW EXECUTE FUNCTION public.recalc_package_totals();

-- 6. Backfill from mlm_packages + mlm_package_products
INSERT INTO public.packages (id, name, category, image_url, description, total_pv, total_mrp, total_dp, gst_percent, active, sort_order, legacy_mlm_package_id, created_at, updated_at)
SELECT gen_random_uuid(), mp.name, 'other'::public.package_category, mp.image_url, mp.description,
       mp.pv, mp.amount, mp.amount, 18, mp.active, mp.sort_order, mp.id, mp.created_at, mp.updated_at
FROM public.mlm_packages mp
WHERE NOT EXISTS (SELECT 1 FROM public.packages p WHERE p.legacy_mlm_package_id = mp.id);

INSERT INTO public.package_items (package_id, product_id, product_name, quantity, unit_mrp, unit_dp, unit_pv, gst_percent, sort_order)
SELECT p.id, mpp.product_id,
       mpp.product_name,
       mpp.quantity,
       COALESCE(pr.mrp, 0),
       COALESCE(pr.distributor_price, pr.discount_price, pr.price, 0),
       COALESCE(pr.pv, 0),
       COALESCE(pr.gst_percent, 18),
       mpp.sort_order
FROM public.mlm_package_products mpp
JOIN public.packages p ON p.legacy_mlm_package_id = mpp.package_id
LEFT JOIN public.products pr ON pr.id = mpp.product_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.package_items pi
   WHERE pi.package_id = p.id AND pi.product_name = mpp.product_name
);

-- 7. Updated PV resolver: prefer new packages table
CREATE OR REPLACE FUNCTION public.get_package_pv(p_package text)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pv numeric; v_amount numeric; v_uuid uuid;
BEGIN
  IF p_package IS NULL OR p_package = '' THEN RETURN 0; END IF;

  -- try uuid match against new packages
  BEGIN
    v_uuid := p_package::uuid;
    SELECT total_pv INTO v_pv FROM public.packages WHERE id = v_uuid LIMIT 1;
    IF v_pv IS NOT NULL THEN RETURN v_pv; END IF;
  EXCEPTION WHEN OTHERS THEN NULL; END;

  -- try name match
  SELECT total_pv INTO v_pv FROM public.packages WHERE name = p_package AND active = true ORDER BY updated_at DESC LIMIT 1;
  IF v_pv IS NOT NULL AND v_pv > 0 THEN RETURN v_pv; END IF;

  -- legacy aliases
  IF p_package IN ('Gold','9999') THEN RETURN 100; END IF;
  IF p_package IN ('Silver','4999','4990') THEN RETURN 50; END IF;
  IF p_package IN ('Starter','Starter2490','2490') THEN RETURN 30; END IF;

  -- legacy numeric amount lookup
  BEGIN
    v_amount := p_package::numeric;
    SELECT pv INTO v_pv FROM public.mlm_packages WHERE amount = v_amount LIMIT 1;
  EXCEPTION WHEN OTHERS THEN v_pv := NULL; END;
  IF v_pv IS NULL THEN
    SELECT pv INTO v_pv FROM public.mlm_packages WHERE name = p_package LIMIT 1;
  END IF;
  RETURN COALESCE(v_pv, 0);
END $$;

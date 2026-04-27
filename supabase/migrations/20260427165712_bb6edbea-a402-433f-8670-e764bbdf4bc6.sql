-- Packages table: admin-defined bundles with a target total (GST-inclusive)
CREATE TABLE public.billing_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  target_total numeric NOT NULL DEFAULT 0,
  gst_percent numeric NOT NULL DEFAULT 18,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Items inside a package (GST-inclusive prices)
CREATE TABLE public.billing_package_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.billing_packages(id) ON DELETE CASCADE,
  product_name text NOT NULL,
  hsn_code text,
  quantity numeric NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL DEFAULT 0,
  line_total numeric NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_billing_package_items_package ON public.billing_package_items(package_id);

ALTER TABLE public.billing_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_package_items ENABLE ROW LEVEL SECURITY;

-- Anyone can view active packages (so customer-facing pages can list them later)
CREATE POLICY "Anyone can view active packages"
ON public.billing_packages FOR SELECT
USING (active = true OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage packages"
ON public.billing_packages FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view items of active packages"
ON public.billing_package_items FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.billing_packages p
    WHERE p.id = package_id AND (p.active = true OR has_role(auth.uid(), 'admin'::app_role))
  )
);

CREATE POLICY "Admins manage package items"
ON public.billing_package_items FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_billing_packages_updated
BEFORE UPDATE ON public.billing_packages
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
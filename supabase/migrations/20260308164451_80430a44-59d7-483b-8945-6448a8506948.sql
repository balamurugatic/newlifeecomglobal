
-- Distributor leads table (public-facing form submissions)
CREATE TABLE public.distributor_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  mobile text NOT NULL,
  whatsapp_number text,
  city text,
  state text NOT NULL DEFAULT 'Tamil Nadu',
  interested_products text,
  status text NOT NULL DEFAULT 'new',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.distributor_leads ENABLE ROW LEVEL SECURITY;

-- Anyone can insert (public form)
CREATE POLICY "Anyone can submit lead" ON public.distributor_leads
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Only admin/staff can view/manage
CREATE POLICY "Staff+ can view leads" ON public.distributor_leads
  FOR SELECT TO authenticated USING (
    has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff')
  );

CREATE POLICY "Staff+ can update leads" ON public.distributor_leads
  FOR UPDATE TO authenticated USING (
    has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff')
  );

CREATE POLICY "Admin can delete leads" ON public.distributor_leads
  FOR DELETE TO authenticated USING (
    has_role(auth.uid(), 'admin')
  );

-- Company settings table (single row)
CREATE TABLE public.company_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL DEFAULT 'NEWLIFE GLOBAL E-COMMERCE PVT LTD',
  whatsapp_number text NOT NULL DEFAULT '919087843077',
  admin_number text NOT NULL DEFAULT '919087843077',
  logo_url text,
  training_link text DEFAULT '/training',
  catalogue_link text DEFAULT '/catalogue',
  upi_id text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- Anyone can read settings
CREATE POLICY "Anyone can read settings" ON public.company_settings
  FOR SELECT TO anon, authenticated USING (true);

-- Only admin can update
CREATE POLICY "Admin can manage settings" ON public.company_settings
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'));

-- Insert default settings row
INSERT INTO public.company_settings (company_name) VALUES ('NEWLIFE GLOBAL E-COMMERCE PVT LTD');

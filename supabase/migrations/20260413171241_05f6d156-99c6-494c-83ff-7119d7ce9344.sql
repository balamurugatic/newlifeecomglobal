
-- Service Centers table
CREATE TABLE public.service_centers (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  center_code text NOT NULL UNIQUE,
  name text NOT NULL,
  contact_number text,
  address text,
  email text,
  status text NOT NULL DEFAULT 'active',
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.service_centers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage service centers" ON public.service_centers FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can view service centers" ON public.service_centers FOR SELECT TO authenticated USING (true);

CREATE TRIGGER update_service_centers_updated_at BEFORE UPDATE ON public.service_centers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Sequence for center codes
CREATE SEQUENCE IF NOT EXISTS service_center_code_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_center_code()
RETURNS text
LANGUAGE sql
SET search_path = 'public'
AS $$
  SELECT 'SC-' || LPAD(nextval('service_center_code_seq')::text, 4, '0')
$$;

-- E-PINs table
CREATE TABLE public.epins (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pin_code text NOT NULL UNIQUE,
  package_type text NOT NULL,
  package_amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'available',
  assigned_to_center uuid REFERENCES public.service_centers(id) ON DELETE SET NULL,
  used_by_user uuid,
  generated_by uuid,
  batch_id text,
  locked boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  used_at timestamp with time zone,
  transferred_at timestamp with time zone
);

ALTER TABLE public.epins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all epins" ON public.epins FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can view own used epins" ON public.epins FOR SELECT USING (auth.uid() = used_by_user);

CREATE INDEX idx_epins_status ON public.epins(status);
CREATE INDEX idx_epins_center ON public.epins(assigned_to_center);
CREATE INDEX idx_epins_batch ON public.epins(batch_id);

-- E-PIN Transfers table
CREATE TABLE public.epin_transfers (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  to_center_id uuid NOT NULL REFERENCES public.service_centers(id) ON DELETE CASCADE,
  epin_count integer NOT NULL DEFAULT 0,
  package_type text,
  notes text,
  transferred_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.epin_transfers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage transfers" ON public.epin_transfers FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- E-PIN Transaction Log
CREATE TABLE public.epin_transaction_log (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  epin_id uuid REFERENCES public.epins(id) ON DELETE SET NULL,
  action text NOT NULL,
  from_entity text,
  to_entity text,
  performed_by uuid,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.epin_transaction_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage transaction log" ON public.epin_transaction_log FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

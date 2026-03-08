
CREATE OR REPLACE FUNCTION public.generate_customer_code()
RETURNS text LANGUAGE sql SET search_path = public AS $$
  SELECT 'CUST-' || LPAD(nextval('customer_code_seq')::text, 4, '0')
$$;

CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS text LANGUAGE sql SET search_path = public AS $$
  SELECT 'INV-' || TO_CHAR(CURRENT_DATE, 'YYMM') || '-' || LPAD(nextval('invoice_number_seq')::text, 4, '0')
$$;

CREATE OR REPLACE FUNCTION public.generate_employee_code()
RETURNS text LANGUAGE sql SET search_path = public AS $$
  SELECT 'EMP-' || LPAD(nextval('employee_code_seq')::text, 4, '0')
$$;

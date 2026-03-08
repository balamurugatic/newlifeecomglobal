
-- Customers table
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_code text NOT NULL UNIQUE,
  name text NOT NULL,
  mobile text,
  email text,
  gstin text,
  address text,
  city text,
  state text NOT NULL DEFAULT 'Maharashtra',
  pincode text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage customers" ON public.customers FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

CREATE SEQUENCE IF NOT EXISTS customer_code_seq START 1;

-- Products table
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  hsn_code text,
  gst_percent numeric NOT NULL DEFAULT 18,
  price numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'PCS',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage products" ON public.products FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Invoices table
CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  customer_id uuid REFERENCES public.customers(id) NOT NULL,
  invoice_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  subtotal numeric NOT NULL DEFAULT 0,
  cgst numeric NOT NULL DEFAULT 0,
  sgst numeric NOT NULL DEFAULT 0,
  igst numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  is_igst boolean NOT NULL DEFAULT false,
  company_state text NOT NULL DEFAULT 'Maharashtra',
  notes text,
  upi_id text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage invoices" ON public.invoices FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

CREATE SEQUENCE IF NOT EXISTS invoice_number_seq START 1;

-- Invoice items table
CREATE TABLE public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE CASCADE NOT NULL,
  product_id uuid REFERENCES public.products(id),
  description text NOT NULL,
  hsn_code text,
  quantity numeric NOT NULL DEFAULT 1,
  price numeric NOT NULL DEFAULT 0,
  gst_percent numeric NOT NULL DEFAULT 18,
  amount numeric NOT NULL DEFAULT 0
);
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage invoice items" ON public.invoice_items FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Employees table
CREATE TABLE public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code text NOT NULL UNIQUE,
  name text NOT NULL,
  mobile text,
  email text,
  designation text,
  basic_salary numeric NOT NULL DEFAULT 0,
  bank_name text,
  account_number text,
  ifsc_code text,
  pan_number text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage employees" ON public.employees FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

CREATE SEQUENCE IF NOT EXISTS employee_code_seq START 1;

-- Payslips table
CREATE TABLE public.payslips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid REFERENCES public.employees(id) NOT NULL,
  month integer NOT NULL,
  year integer NOT NULL,
  basic numeric NOT NULL DEFAULT 0,
  hra numeric NOT NULL DEFAULT 0,
  incentives numeric NOT NULL DEFAULT 0,
  bonus numeric NOT NULL DEFAULT 0,
  deductions numeric NOT NULL DEFAULT 0,
  net_salary numeric NOT NULL DEFAULT 0,
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(employee_id, month, year)
);
ALTER TABLE public.payslips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage payslips" ON public.payslips FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Helper functions
CREATE OR REPLACE FUNCTION public.generate_customer_code()
RETURNS text LANGUAGE sql AS $$
  SELECT 'CUST-' || LPAD(nextval('customer_code_seq')::text, 4, '0')
$$;

CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS text LANGUAGE sql AS $$
  SELECT 'INV-' || TO_CHAR(CURRENT_DATE, 'YYMM') || '-' || LPAD(nextval('invoice_number_seq')::text, 4, '0')
$$;

CREATE OR REPLACE FUNCTION public.generate_employee_code()
RETURNS text LANGUAGE sql AS $$
  SELECT 'EMP-' || LPAD(nextval('employee_code_seq')::text, 4, '0')
$$;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS mrp numeric NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_price numeric NOT NULL DEFAULT 0;
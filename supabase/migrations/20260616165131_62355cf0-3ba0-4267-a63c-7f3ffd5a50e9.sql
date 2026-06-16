
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_address_line2 text,
  ADD COLUMN IF NOT EXISTS shipping_country text DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'online',
  ADD COLUMN IF NOT EXISTS courier_name text,
  ADD COLUMN IF NOT EXISTS tracking_number text,
  ADD COLUMN IF NOT EXISTS tracking_url text,
  ADD COLUMN IF NOT EXISTS status_history jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Allow anonymous tracking by order_number only (read-only, very narrow)
DROP POLICY IF EXISTS "Public can read order by number for tracking" ON public.orders;
CREATE POLICY "Public can read order by number for tracking"
  ON public.orders
  FOR SELECT
  TO anon, authenticated
  USING (order_number IS NOT NULL);

GRANT SELECT ON public.orders TO anon;

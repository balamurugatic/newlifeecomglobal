
DROP POLICY IF EXISTS "Public can read order by number for tracking" ON public.orders;
REVOKE SELECT ON public.orders FROM anon;

CREATE OR REPLACE FUNCTION public.get_order_tracking(p_order_number text)
RETURNS TABLE (
  order_number text,
  order_status text,
  payment_status text,
  payment_method text,
  courier_name text,
  tracking_number text,
  tracking_url text,
  status_history jsonb,
  shipping_city text,
  shipping_state text,
  total numeric,
  created_at timestamptz,
  customer_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.order_number, o.order_status, o.payment_status, o.payment_method,
    o.courier_name, o.tracking_number, o.tracking_url, o.status_history,
    o.shipping_city, o.shipping_state, o.total, o.created_at,
    COALESCE(o.guest_name, (SELECT full_name FROM public.profiles p WHERE p.user_id = o.user_id), 'Customer') AS customer_name
  FROM public.orders o
  WHERE upper(trim(o.order_number)) = upper(trim(p_order_number))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_order_tracking(text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_order_tracking(text) TO anon, authenticated;

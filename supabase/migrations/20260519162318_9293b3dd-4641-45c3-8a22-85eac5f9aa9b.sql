
-- distributor_leads: require basic field validation instead of true
DROP POLICY IF EXISTS "Anyone can submit lead" ON public.distributor_leads;
CREATE POLICY "Anyone can submit lead"
ON public.distributor_leads
FOR INSERT
TO anon, authenticated
WITH CHECK (
  full_name IS NOT NULL AND length(btrim(full_name)) > 0
  AND mobile IS NOT NULL AND length(btrim(mobile)) >= 7
);

-- orders: prevent impersonating other authenticated users
DROP POLICY IF EXISTS "Anyone can insert order" ON public.orders;
CREATE POLICY "Anyone can insert order"
ON public.orders
FOR INSERT
TO anon, authenticated
WITH CHECK (
  user_id IS NULL OR user_id = auth.uid()
);

-- order_items: must belong to an order the caller is allowed to have created
DROP POLICY IF EXISTS "Anyone can insert order items" ON public.order_items;
CREATE POLICY "Anyone can insert order items"
ON public.order_items
FOR INSERT
TO anon, authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND (o.user_id IS NULL OR o.user_id = auth.uid())
  )
);

-- popup_analytics: prevent attributing events to other users
DROP POLICY IF EXISTS "Anyone can insert analytics" ON public.popup_analytics;
CREATE POLICY "Anyone can insert analytics"
ON public.popup_analytics
FOR INSERT
TO anon, authenticated
WITH CHECK (
  user_id IS NULL OR user_id = auth.uid()
);

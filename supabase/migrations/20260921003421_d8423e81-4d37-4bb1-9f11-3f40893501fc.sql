DROP POLICY IF EXISTS "Users insert own purchases" ON public.mlm_package_purchases;
CREATE POLICY "Users insert own pending purchases"
ON public.mlm_package_purchases
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND payment_status = 'pending'
  AND package_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.mlm_packages p
    WHERE p.id = package_id
      AND p.active = true
      AND p.name = package_name
      AND p.amount = amount
      AND p.pv = pv
  )
);

DROP POLICY IF EXISTS "Anyone can insert order" ON public.orders;
CREATE POLICY "Customers create pending orders"
ON public.orders
FOR INSERT
TO anon, authenticated
WITH CHECK (
  ((auth.uid() IS NULL AND user_id IS NULL) OR (auth.uid() IS NOT NULL AND user_id = auth.uid()))
  AND payment_status = 'pending'
  AND order_status = 'placed'
  AND razorpay_order_id IS NULL
  AND razorpay_payment_id IS NULL
  AND razorpay_signature IS NULL
  AND pv_credited = false
);

DROP POLICY IF EXISTS "Users can create orders" ON public.user_orders;
CREATE POLICY "Users create pending orders"
ON public.user_orders
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND payment_status = 'pending'
  AND status = 'pending'
);

DROP POLICY IF EXISTS "Anyone authenticated can read sc settings" ON public.service_center_settings;
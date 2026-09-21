DROP POLICY IF EXISTS "Users insert own pending purchases" ON public.mlm_package_purchases;
CREATE POLICY "Users insert own pending purchases"
ON public.mlm_package_purchases
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = mlm_package_purchases.user_id
  AND mlm_package_purchases.payment_status = 'pending'
  AND mlm_package_purchases.package_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.mlm_packages AS package_master
    WHERE package_master.id = mlm_package_purchases.package_id
      AND package_master.active = true
      AND package_master.name = mlm_package_purchases.package_name
      AND package_master.amount = mlm_package_purchases.amount
      AND package_master.pv = mlm_package_purchases.pv
  )
);
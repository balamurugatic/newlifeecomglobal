
DROP POLICY IF EXISTS "Center users can insert logs" ON public.epin_transaction_log;

CREATE POLICY "Admins or center owners can insert logs"
ON public.epin_transaction_log
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = performed_by
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1
      FROM public.epins e
      JOIN public.service_centers sc ON sc.id = e.assigned_to_center
      WHERE e.id = epin_transaction_log.epin_id
        AND sc.user_id = auth.uid()
        AND sc.status = 'active'
    )
    OR EXISTS (
      SELECT 1 FROM public.epins e
      WHERE e.id = epin_transaction_log.epin_id
        AND e.assigned_to_user = auth.uid()
    )
  )
);

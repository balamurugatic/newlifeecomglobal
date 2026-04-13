
-- Add user_id to service_centers to link with auth
ALTER TABLE public.service_centers ADD COLUMN user_id uuid UNIQUE;

-- Service center users can view their own center
CREATE POLICY "Center users can view own center" ON public.service_centers
FOR SELECT USING (auth.uid() = user_id);

-- Service center users can view their assigned E-PINs
CREATE POLICY "Center users can view assigned epins" ON public.epins
FOR SELECT USING (
  assigned_to_center IN (
    SELECT id FROM public.service_centers WHERE user_id = auth.uid()
  )
);

-- Center users can update their assigned E-PINs (to mark as used)
CREATE POLICY "Center users can update assigned epins" ON public.epins
FOR UPDATE USING (
  assigned_to_center IN (
    SELECT id FROM public.service_centers WHERE user_id = auth.uid()
  )
);

-- Center users can view transfers to their center
CREATE POLICY "Center users can view own transfers" ON public.epin_transfers
FOR SELECT USING (
  to_center_id IN (
    SELECT id FROM public.service_centers WHERE user_id = auth.uid()
  )
);

-- Center users can insert transaction logs
CREATE POLICY "Center users can insert logs" ON public.epin_transaction_log
FOR INSERT WITH CHECK (auth.uid() = performed_by);

-- Center users can view their own logs
CREATE POLICY "Center users can view own logs" ON public.epin_transaction_log
FOR SELECT USING (auth.uid() = performed_by);

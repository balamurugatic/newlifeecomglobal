DROP POLICY IF EXISTS "Signed-in users read statement settings" ON public.statement_settings;
CREATE POLICY "Members and admins read statement settings" ON public.statement_settings FOR SELECT TO authenticated
USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR EXISTS (SELECT 1 FROM public.mlm_members m WHERE m.user_id = auth.uid()));
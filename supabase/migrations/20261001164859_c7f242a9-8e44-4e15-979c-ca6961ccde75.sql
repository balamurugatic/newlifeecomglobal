CREATE POLICY "Admins manage compliance files" ON storage.objects FOR ALL TO authenticated
USING (bucket_id='compliance-docs' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')))
WITH CHECK (bucket_id='compliance-docs' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')));
CREATE POLICY "Anon can view mlm members for sponsor lookup"
ON public.mlm_members
FOR SELECT
TO anon
USING (true);
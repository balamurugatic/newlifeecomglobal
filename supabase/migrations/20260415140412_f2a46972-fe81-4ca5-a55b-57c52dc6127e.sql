CREATE POLICY "Anon can view profiles for signup"
ON public.profiles
FOR SELECT
TO anon
USING (true);
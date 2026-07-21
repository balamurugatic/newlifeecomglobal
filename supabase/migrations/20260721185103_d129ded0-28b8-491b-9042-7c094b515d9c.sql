
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own bank" ON public.user_bank_details;
CREATE POLICY "Users can update own bank" ON public.user_bank_details FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own kyc" ON public.user_kyc;
CREATE POLICY "Users can update own kyc" ON public.user_kyc FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own settings" ON public.user_settings;
CREATE POLICY "Users update own settings" ON public.user_settings FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own progress" ON public.video_progress;
CREATE POLICY "Users update own progress" ON public.video_progress FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Center users can update assigned epins" ON public.epins;
CREATE POLICY "Center users can update assigned epins" ON public.epins FOR UPDATE
USING (assigned_to_center IN (SELECT id FROM public.service_centers WHERE user_id = auth.uid()))
WITH CHECK (assigned_to_center IN (SELECT id FROM public.service_centers WHERE user_id = auth.uid()));

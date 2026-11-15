ALTER TABLE public.service_centers
  ADD COLUMN IF NOT EXISTS login_user_id text,
  ADD COLUMN IF NOT EXISTS contact_person text,
  ADD COLUMN IF NOT EXISTS district text,
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS pincode text,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
UPDATE public.service_centers SET login_user_id = center_code WHERE login_user_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS service_centers_login_user_id_uq ON public.service_centers (upper(login_user_id));
CREATE UNIQUE INDEX IF NOT EXISTS service_centers_center_code_uq ON public.service_centers (center_code);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_service_center boolean NOT NULL DEFAULT false;
UPDATE public.profiles p SET is_service_center = true FROM public.service_centers sc WHERE sc.user_id = p.user_id;
DROP POLICY IF EXISTS "Center users can view own center" ON public.service_centers;
CREATE POLICY "Center users can view own center" ON public.service_centers FOR SELECT TO authenticated USING (auth.uid() = user_id AND deleted_at IS NULL);
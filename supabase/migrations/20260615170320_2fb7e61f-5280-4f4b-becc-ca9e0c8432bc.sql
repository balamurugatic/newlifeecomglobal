
-- 1) company_settings: restrict public read; expose safe columns via a public view
DROP POLICY IF EXISTS "Anyone can read settings" ON public.company_settings;

CREATE POLICY "Authenticated can read settings"
  ON public.company_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE OR REPLACE VIEW public.company_settings_public
WITH (security_invoker = on) AS
SELECT id, company_name, whatsapp_number, logo_url,
       training_link, catalogue_link, company_address, upi_id, updated_at
FROM public.company_settings;

GRANT SELECT ON public.company_settings_public TO anon, authenticated;

-- 2) admin_2fa: add write policies for the owner
CREATE POLICY "Users insert own 2FA"
  ON public.admin_2fa FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own 2FA"
  ON public.admin_2fa FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users or admins delete 2FA"
  ON public.admin_2fa FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));


CREATE TABLE IF NOT EXISTS public.statement_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  weekly_enabled BOOLEAN NOT NULL DEFAULT true,
  monthly_enabled BOOLEAN NOT NULL DEFAULT true,
  show_member_photo BOOLEAN NOT NULL DEFAULT true,
  show_bank_details BOOLEAN NOT NULL DEFAULT false,
  footer_note TEXT NOT NULL DEFAULT 'System generated statement. Your Growth Is Our Mission.',
  watermark_text TEXT NOT NULL DEFAULT 'NEWLIFE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.statement_settings TO authenticated, anon;
GRANT ALL ON public.statement_settings TO service_role;

ALTER TABLE public.statement_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read statement settings"
  ON public.statement_settings FOR SELECT
  USING (true);

CREATE POLICY "Admins manage statement settings"
  ON public.statement_settings FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_statement_settings_updated_at
  BEFORE UPDATE ON public.statement_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.statement_settings (weekly_enabled, monthly_enabled, show_member_photo)
SELECT true, true, true
WHERE NOT EXISTS (SELECT 1 FROM public.statement_settings);

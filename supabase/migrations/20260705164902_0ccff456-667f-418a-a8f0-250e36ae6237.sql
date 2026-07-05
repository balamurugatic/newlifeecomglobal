ALTER TABLE public.statement_settings
  ADD COLUMN IF NOT EXISTS auto_email_weekly BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_email_monthly BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_weekly_run_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_monthly_run_at TIMESTAMPTZ;
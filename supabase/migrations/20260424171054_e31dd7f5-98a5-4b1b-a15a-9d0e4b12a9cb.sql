
ALTER TABLE public.daily_quotes
  ADD COLUMN IF NOT EXISTS quote_text_ta text,
  ADD COLUMN IF NOT EXISTS tag_ta text;

ALTER TABLE public.festival_greetings
  ADD COLUMN IF NOT EXISTS greeting_title_ta text,
  ADD COLUMN IF NOT EXISTS greeting_message_ta text,
  ADD COLUMN IF NOT EXISTS cta_text_ta text,
  ADD COLUMN IF NOT EXISTS icon text,
  ADD COLUMN IF NOT EXISTS countdown_days integer NOT NULL DEFAULT 3;

CREATE TABLE IF NOT EXISTS public.popup_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  popup_type text NOT NULL,
  popup_id uuid,
  event_type text NOT NULL,
  language text DEFAULT 'en',
  user_id uuid,
  session_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_popup_analytics_popup ON public.popup_analytics(popup_id, event_type);
CREATE INDEX IF NOT EXISTS idx_popup_analytics_created ON public.popup_analytics(created_at DESC);

ALTER TABLE public.popup_analytics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert analytics" ON public.popup_analytics
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Admins read analytics" ON public.popup_analytics
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

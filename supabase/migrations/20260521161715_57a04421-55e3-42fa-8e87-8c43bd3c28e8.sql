
-- WEBINARS
CREATE TABLE public.webinars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'Business Opportunity',
  speaker text,
  banner_url text,
  meeting_link text,
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 60,
  status text NOT NULL DEFAULT 'scheduled', -- scheduled | live | completed | cancelled
  replay_url text,
  max_attendees integer,
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_webinars_scheduled_at ON public.webinars(scheduled_at DESC);
CREATE INDEX idx_webinars_status ON public.webinars(status);

ALTER TABLE public.webinars ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published webinars"
  ON public.webinars FOR SELECT
  USING (is_published = true OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage webinars"
  ON public.webinars FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_webinars_updated_at
  BEFORE UPDATE ON public.webinars
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- WEBINAR REGISTRATIONS
CREATE TABLE public.webinar_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webinar_id uuid NOT NULL REFERENCES public.webinars(id) ON DELETE CASCADE,
  user_id uuid,
  full_name text NOT NULL,
  mobile text NOT NULL,
  whatsapp_number text,
  email text,
  city text,
  profession text,
  interest text,
  attended boolean NOT NULL DEFAULT false,
  attended_at timestamptz,
  feedback text,
  rating integer,
  source text DEFAULT 'website',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (webinar_id, mobile)
);

CREATE INDEX idx_webinar_reg_webinar ON public.webinar_registrations(webinar_id);
CREATE INDEX idx_webinar_reg_user ON public.webinar_registrations(user_id);

ALTER TABLE public.webinar_registrations ENABLE ROW LEVEL SECURITY;

-- Anyone can register (with basic input validation)
CREATE POLICY "Anyone can register for webinar"
  ON public.webinar_registrations FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    full_name IS NOT NULL AND length(btrim(full_name)) > 0
    AND mobile IS NOT NULL AND length(btrim(mobile)) >= 7
    AND (user_id IS NULL OR user_id = auth.uid())
  );

-- Users see their own registrations
CREATE POLICY "Users view own registrations"
  ON public.webinar_registrations FOR SELECT
  USING (auth.uid() = user_id);

-- Staff+ can view & update all
CREATE POLICY "Staff view all registrations"
  ON public.webinar_registrations FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));

CREATE POLICY "Staff update registrations"
  ON public.webinar_registrations FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));

CREATE POLICY "Admin delete registrations"
  ON public.webinar_registrations FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

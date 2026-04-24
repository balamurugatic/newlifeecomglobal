
CREATE TABLE public.daily_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_text text NOT NULL,
  tag text NOT NULL DEFAULT 'Stay Positive',
  language text NOT NULL DEFAULT 'en',
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.daily_quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active quotes" ON public.daily_quotes
  FOR SELECT USING (active = true OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage quotes" ON public.daily_quotes
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TABLE public.festival_greetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  theme text NOT NULL DEFAULT 'diwali',
  greeting_title text NOT NULL,
  greeting_message text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  cta_text text DEFAULT 'Celebrate & Grow with Us',
  cta_link text DEFAULT '/leads',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.festival_greetings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active greetings" ON public.festival_greetings
  FOR SELECT USING (active = true OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage greetings" ON public.festival_greetings
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Seed a few starter quotes
INSERT INTO public.daily_quotes (quote_text, tag) VALUES
  ('Your growth begins the moment you decide to start.', 'Good Morning'),
  ('Small steps every day create big results tomorrow.', 'Stay Positive'),
  ('Dream big. Work hard. Stay humble. Grow daily.', 'Good Morning'),
  ('Success is built one positive choice at a time.', 'Stay Positive'),
  ('Believe in your journey — your best chapter is unwritten.', 'Stay Inspired'),
  ('Discipline today. Freedom tomorrow.', 'Good Morning'),
  ('Your only limit is the one you accept.', 'Stay Positive');

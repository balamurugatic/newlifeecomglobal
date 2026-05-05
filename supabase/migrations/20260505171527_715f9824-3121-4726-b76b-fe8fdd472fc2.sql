-- Ranks catalog (admin-managed)
CREATE TABLE public.ranks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  level integer NOT NULL DEFAULT 1,
  min_left_bv numeric NOT NULL DEFAULT 0,
  min_right_bv numeric NOT NULL DEFAULT 0,
  min_direct_referrals integer NOT NULL DEFAULT 0,
  reward text,
  badge_color text DEFAULT '#D4AF37',
  description text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ranks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active ranks" ON public.ranks
  FOR SELECT USING (active = true OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage ranks" ON public.ranks
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_ranks_updated_at BEFORE UPDATE ON public.ranks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add eligibility fields on mlm_members
ALTER TABLE public.mlm_members
  ADD COLUMN IF NOT EXISTS eligible_rank text,
  ADD COLUMN IF NOT EXISTS rank_status text NOT NULL DEFAULT 'locked',
  ADD COLUMN IF NOT EXISTS rank_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS rank_admin_note text;

-- Seed default ranks
INSERT INTO public.ranks (name, level, min_left_bv, min_right_bv, min_direct_referrals, reward, badge_color, description) VALUES
  ('Starter', 1, 0, 0, 0, 'Welcome Kit', '#9CA3AF', 'Default starting rank'),
  ('Bronze', 2, 25000, 25000, 2, '₹1,000 Bonus', '#CD7F32', 'Bronze achiever'),
  ('Silver', 3, 1.0e5, 1.0e5, 5, '₹5,000 Bonus', '#C0C0C0', 'Silver achiever'),
  ('Gold', 4, 5.0e5, 5.0e5, 10, '₹25,000 + Goa Trip', '#D4AF37', 'Gold achiever'),
  ('Diamond', 5, 2.5e6, 2.5e6, 25, 'Bike + ₹1L Bonus', '#B9F2FF', 'Diamond achiever')
ON CONFLICT (name) DO NOTHING;

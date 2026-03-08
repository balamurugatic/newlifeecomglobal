
-- Prospects/Guests table
CREATE TABLE public.prospects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  city TEXT,
  source TEXT NOT NULL DEFAULT 'Walk-in',
  interest_level TEXT NOT NULL DEFAULT 'Warm',
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  converted BOOLEAN NOT NULL DEFAULT false,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.prospects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage prospects" ON public.prospects FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Meetings table
CREATE TABLE public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id UUID REFERENCES public.prospects(id) ON DELETE CASCADE NOT NULL,
  mode TEXT NOT NULL DEFAULT 'Online',
  scheduled_at TIMESTAMPTZ NOT NULL,
  meeting_link TEXT,
  location TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage meetings" ON public.meetings FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Follow-ups table
CREATE TABLE public.follow_ups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id UUID REFERENCES public.prospects(id) ON DELETE CASCADE,
  customer_id UUID,
  follow_up_number INTEGER NOT NULL DEFAULT 1,
  scheduled_date DATE NOT NULL,
  completed_date DATE,
  type TEXT NOT NULL DEFAULT 'reminder',
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage follow_ups" ON public.follow_ups FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Managed distributors table (CRM tracking, separate from distributor_leads)
CREATE TABLE public.managed_distributors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  city TEXT,
  join_date DATE NOT NULL DEFAULT CURRENT_DATE,
  sponsor_name TEXT,
  rank TEXT DEFAULT 'Starter',
  status TEXT NOT NULL DEFAULT 'Active',
  starter_package TEXT,
  team_count INTEGER NOT NULL DEFAULT 0,
  last_activity TIMESTAMPTZ DEFAULT now(),
  coaching_notes TEXT,
  prospect_id UUID REFERENCES public.prospects(id) ON DELETE SET NULL,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.managed_distributors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage managed_distributors" ON public.managed_distributors FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Customer care table
CREATE TABLE public.customer_care (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  product TEXT,
  purchase_date DATE,
  issue TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_care ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage customer_care" ON public.customer_care FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Complaints table
CREATE TABLE public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customer_care(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL DEFAULT 'General',
  status TEXT NOT NULL DEFAULT 'Open',
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff+ can manage complaints" ON public.complaints FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'staff'));

-- Add foreign key for follow_ups to customer_care
ALTER TABLE public.follow_ups ADD CONSTRAINT follow_ups_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customer_care(id) ON DELETE CASCADE;

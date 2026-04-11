
-- Fix: Remove overly permissive SELECT on mlm_members
DROP POLICY "Users can view their downline" ON public.mlm_members;
-- Allow authenticated users to view all members (needed for tree view)
CREATE POLICY "Authenticated can view mlm members" ON public.mlm_members FOR SELECT TO authenticated USING (true);

-- Fix: Remove overly permissive INSERT on mlm_income
DROP POLICY "System can insert income" ON public.mlm_income;
-- Only admins or the system (via service role) should insert income
CREATE POLICY "Admins can insert income" ON public.mlm_income FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Fix: Remove overly permissive INSERT on wallets
DROP POLICY "System can insert wallet" ON public.wallets;
CREATE POLICY "Admins can insert wallet" ON public.wallets FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));

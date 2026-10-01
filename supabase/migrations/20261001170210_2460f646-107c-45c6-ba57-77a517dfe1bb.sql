CREATE TABLE public.legal_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  member_code text,
  page_slug text NOT NULL,
  version_id uuid NOT NULL REFERENCES public.legal_page_versions(id),
  version int NOT NULL,
  status text NOT NULL DEFAULT 'accepted',
  accepted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, version_id)
);
GRANT SELECT ON public.legal_acceptances TO authenticated;
GRANT ALL ON public.legal_acceptances TO service_role;
ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin read acceptances" ON public.legal_acceptances FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE TABLE public.direct_seller_onboarding (
  user_id uuid PRIMARY KEY,
  final_submitted_at timestamptz,
  admin_approved_at timestamptz,
  admin_approved_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.direct_seller_onboarding TO authenticated;
GRANT ALL ON public.direct_seller_onboarding TO service_role;
ALTER TABLE public.direct_seller_onboarding ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin read onboarding" ON public.direct_seller_onboarding FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));
CREATE TRIGGER t_dso_u BEFORE UPDATE ON public.direct_seller_onboarding FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Seller accepts the currently published Agreement + Code of Conduct and submits
CREATE OR REPLACE FUNCTION public.accept_direct_seller_terms()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); mc text; a record; c record;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM user_kyc WHERE user_id=uid AND status='approved') THEN RAISE EXCEPTION 'KYC must be verified first'; END IF;
  SELECT v.id, v.version INTO a FROM legal_page_versions v JOIN legal_pages p ON p.id=v.page_id
   WHERE p.slug='direct-seller-agreement' AND v.status='published' AND v.approved_by IS NOT NULL;
  SELECT v.id, v.version INTO c FROM legal_page_versions v JOIN legal_pages p ON p.id=v.page_id
   WHERE p.slug='code-of-conduct' AND v.status='published' AND v.approved_by IS NOT NULL;
  IF a.id IS NULL OR c.id IS NULL THEN RAISE EXCEPTION 'The approved agreement is not published yet'; END IF;
  SELECT member_code INTO mc FROM mlm_members WHERE user_id=uid LIMIT 1;
  INSERT INTO legal_acceptances(user_id,member_code,page_slug,version_id,version) VALUES
    (uid,mc,'direct-seller-agreement',a.id,a.version),(uid,mc,'code-of-conduct',c.id,c.version)
  ON CONFLICT (user_id,version_id) DO NOTHING;
  INSERT INTO direct_seller_onboarding(user_id,final_submitted_at) VALUES (uid,now())
  ON CONFLICT (user_id) DO UPDATE SET final_submitted_at=now();
END $$;
REVOKE ALL ON FUNCTION public.accept_direct_seller_terms() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.accept_direct_seller_terms() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_approve_direct_seller(p_user_id uuid, p_approve boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN RAISE EXCEPTION 'Not authorised'; END IF;
  IF p_approve THEN
    IF NOT EXISTS (SELECT 1 FROM user_kyc WHERE user_id=p_user_id AND status='approved') THEN RAISE EXCEPTION 'KYC not verified'; END IF;
    IF NOT EXISTS (SELECT 1 FROM direct_seller_onboarding WHERE user_id=p_user_id AND final_submitted_at IS NOT NULL) THEN RAISE EXCEPTION 'Seller has not accepted the agreement'; END IF;
    UPDATE direct_seller_onboarding SET admin_approved_at=now(), admin_approved_by=auth.uid() WHERE user_id=p_user_id;
  ELSE
    UPDATE direct_seller_onboarding SET admin_approved_at=NULL, admin_approved_by=NULL WHERE user_id=p_user_id;
  END IF;
  PERFORM log_admin_action('direct_seller_approval', 'direct_seller_onboarding', p_user_id::text, jsonb_build_object('approved',p_approve));
EXCEPTION WHEN undefined_function THEN NULL;
END $$;
REVOKE ALL ON FUNCTION public.admin_approve_direct_seller(uuid,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_direct_seller(uuid,boolean) TO authenticated;
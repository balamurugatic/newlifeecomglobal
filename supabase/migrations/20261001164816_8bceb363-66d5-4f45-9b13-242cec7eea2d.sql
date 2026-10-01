CREATE TABLE public.legal_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  published_content text,
  published_version int,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.legal_pages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.legal_pages TO authenticated;
GRANT ALL ON public.legal_pages TO service_role;
ALTER TABLE public.legal_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads legal pages" ON public.legal_pages FOR SELECT USING (true);
CREATE POLICY "Admins manage legal pages" ON public.legal_pages FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE TABLE public.legal_page_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id uuid NOT NULL REFERENCES public.legal_pages(id) ON DELETE CASCADE,
  version int NOT NULL,
  content text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','legal_review','approved','published','archived')),
  change_note text,
  created_by uuid,
  approved_by uuid,
  approved_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(page_id, version)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.legal_page_versions TO authenticated;
GRANT ALL ON public.legal_page_versions TO service_role;
ALTER TABLE public.legal_page_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage legal versions" ON public.legal_page_versions FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE TABLE public.compliance_officers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  officer_type text NOT NULL CHECK (officer_type IN ('nodal','grievance')),
  name text NOT NULL,
  designation text,
  email text,
  mobile text,
  address text,
  appointment_date date,
  effective_date date,
  status text NOT NULL DEFAULT 'inactive' CHECK (status IN ('active','inactive')),
  appointment_letter_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.compliance_officers TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.compliance_officers TO authenticated;
GRANT ALL ON public.compliance_officers TO service_role;
ALTER TABLE public.compliance_officers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads active officers" ON public.compliance_officers FOR SELECT USING (status='active' OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));
CREATE POLICY "Admins manage officers" ON public.compliance_officers FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE TABLE public.compliance_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  folder text NOT NULL,
  title text NOT NULL,
  file_path text NOT NULL,
  file_name text,
  version int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending_legal_review','approved','archived')),
  expiry_date date,
  notes text,
  uploaded_by uuid,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.compliance_documents TO authenticated;
GRANT ALL ON public.compliance_documents TO service_role;
ALTER TABLE public.compliance_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage compliance docs" ON public.compliance_documents FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE TABLE public.grievance_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no text UNIQUE NOT NULL,
  user_id uuid,
  name text NOT NULL,
  email text,
  mobile text NOT NULL,
  member_code text,
  category text NOT NULL,
  description text NOT NULL,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_review','info_required','resolved','rejected','escalated','closed')),
  assigned_officer_id uuid REFERENCES public.compliance_officers(id),
  resolution_remarks text,
  response_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.grievance_tickets TO authenticated;
GRANT ALL ON public.grievance_tickets TO service_role;
ALTER TABLE public.grievance_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage tickets" ON public.grievance_tickets FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE TABLE public.grievance_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.grievance_tickets(id) ON DELETE CASCADE,
  actor_id uuid,
  action text NOT NULL,
  from_status text,
  to_status text,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.grievance_ticket_events TO authenticated;
GRANT ALL ON public.grievance_ticket_events TO service_role;
ALTER TABLE public.grievance_ticket_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage ticket events" ON public.grievance_ticket_events FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));

CREATE TRIGGER t_legal_pages_u BEFORE UPDATE ON public.legal_pages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER t_legal_versions_u BEFORE UPDATE ON public.legal_page_versions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER t_officers_u BEFORE UPDATE ON public.compliance_officers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER t_cdocs_u BEFORE UPDATE ON public.compliance_documents FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER t_tickets_u BEFORE UPDATE ON public.grievance_tickets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Publishing only allowed from an approved version
CREATE OR REPLACE FUNCTION public.publish_legal_version(p_version_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v record;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN RAISE EXCEPTION 'Not authorised'; END IF;
  SELECT * INTO v FROM legal_page_versions WHERE id=p_version_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Version not found'; END IF;
  IF v.status <> 'approved' OR v.approved_by IS NULL THEN RAISE EXCEPTION 'Only an approved version can be published'; END IF;
  UPDATE legal_page_versions SET status='archived' WHERE page_id=v.page_id AND status='published';
  UPDATE legal_page_versions SET status='published', published_at=now() WHERE id=v.id;
  UPDATE legal_pages SET published_content=v.content, published_version=v.version, published_at=now() WHERE id=v.page_id;
END $$;
REVOKE ALL ON FUNCTION public.publish_legal_version(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.publish_legal_version(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_grievance(p_name text, p_mobile text, p_email text, p_member_code text, p_category text, p_description text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t text; tid uuid;
BEGIN
  IF length(trim(coalesce(p_name,''))) < 2 OR length(p_name) > 100 THEN RAISE EXCEPTION 'Invalid name'; END IF;
  IF regexp_replace(coalesce(p_mobile,''),'\D','','g') !~ '^\d{10,12}$' THEN RAISE EXCEPTION 'Invalid mobile'; END IF;
  IF length(trim(coalesce(p_description,''))) < 10 OR length(p_description) > 3000 THEN RAISE EXCEPTION 'Description must be 10-3000 characters'; END IF;
  IF p_category NOT IN ('product','delivery','refund','return','payment','direct_seller','commission','kyc','account','misleading','other') THEN RAISE EXCEPTION 'Invalid category'; END IF;
  t := 'GR' || to_char(now(),'YYMMDD') || lpad((floor(random()*100000))::text,5,'0');
  INSERT INTO grievance_tickets(ticket_no,user_id,name,email,mobile,member_code,category,description)
  VALUES (t, auth.uid(), trim(p_name), nullif(trim(p_email),''), regexp_replace(p_mobile,'\D','','g'), nullif(trim(p_member_code),''), p_category, trim(p_description))
  RETURNING id INTO tid;
  INSERT INTO grievance_ticket_events(ticket_id,actor_id,action,to_status) VALUES (tid,auth.uid(),'created','open');
  RETURN t;
END $$;
GRANT EXECUTE ON FUNCTION public.submit_grievance(text,text,text,text,text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.track_grievance(p_ticket_no text, p_mobile text)
RETURNS TABLE(ticket_no text, category text, status text, created_at timestamptz, resolution_remarks text, resolved_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT g.ticket_no,g.category,g.status,g.created_at,g.resolution_remarks,g.resolved_at FROM grievance_tickets g
  WHERE g.ticket_no=upper(trim(p_ticket_no)) AND g.mobile=regexp_replace(p_mobile,'\D','','g');
$$;
GRANT EXECUTE ON FUNCTION public.track_grievance(text,text) TO anon, authenticated;

INSERT INTO public.legal_pages(slug,title,sort_order) VALUES
('terms','Terms & Conditions',1),('privacy','Privacy Policy',2),('refund','Refund Policy',3),('return','Return Policy',4),
('cancellation','Cancellation Policy',5),('shipping','Shipping & Delivery Policy',6),('direct-selling-policy','Direct Selling Policy',7),
('code-of-conduct','Direct Seller Code of Conduct',8),('direct-seller-agreement','Direct Seller Agreement',9),('grievance-redressal','Grievance Redressal',10),
('nodal-officer','Nodal Officer',11),('product-disclaimer','Product Disclaimer',12),('income-disclaimer','Income / Business Opportunity Disclaimer',13),
('cookie-policy','Cookie Policy',14),('contact','Contact Us',15),('company-disclosure','Company Disclosure',16)
ON CONFLICT (slug) DO NOTHING;
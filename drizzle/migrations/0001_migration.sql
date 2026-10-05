CREATE INDEX IF NOT EXISTS idx_mlm_members_parent_pos ON public.mlm_members(placement_parent_id, position);

CREATE OR REPLACE FUNCTION public.get_downlines(
  p_member_id uuid DEFAULT NULL, p_side text DEFAULT 'left',
  p_year int DEFAULT NULL, p_week int DEFAULT NULL,
  p_search text DEFAULT NULL, p_package text DEFAULT NULL, p_status text DEFAULT NULL,
  p_kyc text DEFAULT NULL, p_referrer text DEFAULT NULL,
  p_from date DEFAULT NULL, p_to date DEFAULT NULL,
  p_limit int DEFAULT 25, p_offset int DEFAULT 0)
RETURNS TABLE(total bigint, member_code text, full_name text, mobile text, placement text,
  referrer_code text, referrer_name text, package text, pv numeric, joined_at timestamptz,
  status text, kyc_status text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_root uuid; v_side text := lower(coalesce(p_side,'left'));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_member_id IS NOT NULL AND (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin')) THEN
    v_root := p_member_id;
  ELSE
    SELECT id INTO v_root FROM mlm_members WHERE user_id = auth.uid() LIMIT 1;
  END IF;
  IF v_root IS NULL THEN RETURN; END IF;
  IF p_limit > 100 THEN p_limit := 100; END IF;
  RETURN QUERY
  WITH RECURSIVE t AS (
    SELECT m.id FROM mlm_members m WHERE m.placement_parent_id = v_root AND m.position = v_side
    UNION ALL
    SELECT m.id FROM mlm_members m JOIN t ON m.placement_parent_id = t.id
  ), rows AS (
    SELECT m.member_code, p.full_name, p.mobile, m.position,
      sm.member_code AS rcode, sp.full_name AS rname, m.join_package,
      get_package_pv(m.join_package) AS pv, m.created_at, m.status, coalesce(k.status,'not_submitted') AS kyc
    FROM t JOIN mlm_members m ON m.id = t.id
    LEFT JOIN profiles p ON p.user_id = m.user_id
    LEFT JOIN mlm_members sm ON sm.id = m.sponsor_id
    LEFT JOIN profiles sp ON sp.user_id = sm.user_id
    LEFT JOIN LATERAL (SELECT status FROM user_kyc WHERE user_id = m.user_id ORDER BY created_at DESC LIMIT 1) k ON true
    WHERE (p_year IS NULL OR extract(isoyear FROM m.created_at AT TIME ZONE 'Asia/Kolkata') = p_year)
      AND (p_week IS NULL OR extract(week FROM m.created_at AT TIME ZONE 'Asia/Kolkata') = p_week)
      AND (p_search IS NULL OR p_search = '' OR m.member_code ILIKE '%'||p_search||'%' OR p.full_name ILIKE '%'||p_search||'%' OR p.mobile ILIKE '%'||p_search||'%')
      AND (p_package IS NULL OR p_package = '' OR m.join_package ILIKE p_package)
      AND (p_status IS NULL OR p_status = '' OR m.status = p_status)
      AND (p_kyc IS NULL OR p_kyc = '' OR coalesce(k.status,'not_submitted') = p_kyc)
      AND (p_referrer IS NULL OR p_referrer = '' OR sm.member_code ILIKE '%'||p_referrer||'%')
      AND (p_from IS NULL OR m.created_at::date >= p_from)
      AND (p_to IS NULL OR m.created_at::date <= p_to)
  )
  SELECT count(*) OVER (), r.member_code, r.full_name, r.mobile, r.position, r.rcode, r.rname,
    r.join_package, r.pv, r.created_at, r.status, r.kyc
  FROM rows r ORDER BY r.created_at DESC LIMIT p_limit OFFSET p_offset;
END $$;
REVOKE ALL ON FUNCTION public.get_downlines FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_downlines TO authenticated;
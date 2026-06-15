
-- 1) company_settings: revoke sensitive columns from anon
REVOKE SELECT (gstin, admin_number, welcome_template, invoice_gst_percent) ON public.company_settings FROM anon;

-- 2) mlm_members: drop the broad authenticated SELECT policy
DROP POLICY IF EXISTS "Authenticated can view mlm members (minimal)" ON public.mlm_members;

-- Public tree view: only safe columns; numeric/financial fields zeroed for consumers.
-- View runs as owner (postgres) by default, bypassing underlying RLS — safe because
-- we explicitly exclude every sensitive column here.
CREATE OR REPLACE VIEW public.mlm_tree_public AS
SELECT
  id, user_id, member_code, sponsor_id, placement_parent_id, position,
  COALESCE(rank, 'Starter') AS rank, status, join_package, created_at,
  0::numeric AS total_left_bv,
  0::numeric AS total_right_bv,
  0::numeric AS carry_forward_left_bv,
  0::numeric AS carry_forward_right_bv,
  0::numeric AS daily_income,
  0::integer AS total_pairs,
  0::integer AS today_pairs
FROM public.mlm_members;

GRANT SELECT ON public.mlm_tree_public TO authenticated;
GRANT SELECT ON public.mlm_tree_public TO service_role;

-- 3) payout_settings: drop broad authenticated read; admin policy already covers admins
DROP POLICY IF EXISTS "Authenticated read payout settings" ON public.payout_settings;

-- 4) service_centers: drop broad authenticated read; owning user + admin policies remain
DROP POLICY IF EXISTS "Authenticated can view service centers" ON public.service_centers;

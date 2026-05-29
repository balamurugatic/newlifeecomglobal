
REVOKE SELECT (payment_screenshot_url, admin_notes, rank_admin_note, payment_method)
  ON public.mlm_members FROM authenticated;
REVOKE SELECT (payment_screenshot_url, admin_notes, rank_admin_note, payment_method)
  ON public.mlm_members FROM anon;

REVOKE SELECT (upi_id, gstin) ON public.company_settings FROM anon;

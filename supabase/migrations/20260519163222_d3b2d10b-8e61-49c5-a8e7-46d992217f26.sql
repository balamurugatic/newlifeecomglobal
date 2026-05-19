
-- 1) Replace always-true insert policy on user_documents with admin-only
DROP POLICY IF EXISTS "System can insert documents" ON public.user_documents;
CREATE POLICY "Admins can insert documents"
ON public.user_documents
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- 2) Revoke EXECUTE from anon (and PUBLIC) on sensitive SECURITY DEFINER functions.
-- Helpers safe to keep public-callable (used by RLS / signup pre-auth):
--   has_role, check_position_available, get_sponsor_tree_preview, auto_place_member (both signatures)
-- Everything else is locked to authenticated callers only.

REVOKE EXECUTE ON FUNCTION public.add_bv_to_tree(uuid, numeric) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_direct_wallet(uuid, numeric, text) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_repurchase_wallet(uuid, numeric, text) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.apply_repurchase_to_order(uuid, numeric) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.credit_direct_referral(uuid, text, uuid, text, numeric) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.ensure_direct_wallet(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.ensure_repurchase_wallet(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.process_binary_matching(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.transfer_direct_to_main(numeric) FROM anon, PUBLIC;

-- Trigger-only functions: no client should call directly
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_withdrawal_approvals() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_auto_credit_repurchase() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_direct_referral_on_activation() FROM anon, PUBLIC;

-- Grant EXECUTE to authenticated for callable ones
GRANT EXECUTE ON FUNCTION public.admin_adjust_direct_wallet(uuid, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_repurchase_wallet(uuid, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_repurchase_to_order(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_direct_to_main(numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.process_binary_matching(uuid) TO authenticated;

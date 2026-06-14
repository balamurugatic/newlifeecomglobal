
-- 1. SCHEMA EXTENSIONS
ALTER TABLE public.epins ADD COLUMN IF NOT EXISTS assigned_to_user uuid;
ALTER TABLE public.epin_transfers ADD COLUMN IF NOT EXISTS to_user_id uuid;
ALTER TABLE public.epin_transfers ALTER COLUMN to_center_id DROP NOT NULL;
ALTER TABLE public.service_centers ADD COLUMN IF NOT EXISTS login_email text;
CREATE INDEX IF NOT EXISTS idx_epins_assigned_to_user ON public.epins(assigned_to_user);
CREATE INDEX IF NOT EXISTS idx_epin_transfers_to_user ON public.epin_transfers(to_user_id);
DROP POLICY IF EXISTS "Users can view epins assigned to them" ON public.epins;
CREATE POLICY "Users can view epins assigned to them"
ON public.epins FOR SELECT TO authenticated
USING (assigned_to_user = auth.uid());

-- 2. WIPE
DO $$
DECLARE v_admin uuid := '1fb9731f-b9f8-4b03-be9b-dd8158914c0a';
BEGIN
  DELETE FROM public.order_items;
  DELETE FROM public.user_order_items;
  DELETE FROM public.invoice_items;
  DELETE FROM public.billing_package_items;
  DELETE FROM public.mlm_position_history;
  DELETE FROM public.mlm_matching_income_logs;
  DELETE FROM public.repurchase_matching_income_logs;
  DELETE FROM public.mlm_income;
  DELETE FROM public.mlm_package_purchases;
  DELETE FROM public.epin_transaction_log;
  DELETE FROM public.epin_transfers;
  DELETE FROM public.epins;
  DELETE FROM public.payout_logs;
  DELETE FROM public.payout_requests;
  DELETE FROM public.withdrawal_requests;
  DELETE FROM public.direct_wallet_transactions;
  DELETE FROM public.repurchase_wallet_transactions;
  DELETE FROM public.affiliate_wallet_transactions;
  DELETE FROM public.affiliate_wallets;
  DELETE FROM public.direct_wallets;
  DELETE FROM public.repurchase_wallets;
  DELETE FROM public.wallets;
  DELETE FROM public.user_kyc;
  DELETE FROM public.user_bank_details;
  DELETE FROM public.user_documents;
  DELETE FROM public.user_login_logs;
  DELETE FROM public.user_settings;
  DELETE FROM public.fraud_flags;
  DELETE FROM public.video_progress;
  DELETE FROM public.quiz_results;
  DELETE FROM public.webinar_registrations;
  DELETE FROM public.popup_analytics;
  DELETE FROM public.weekly_report_snapshots;
  DELETE FROM public.admin_activity_logs;
  DELETE FROM public.complaints;
  DELETE FROM public.customer_care;
  DELETE FROM public.follow_ups;
  DELETE FROM public.meetings;
  DELETE FROM public.prospects;
  DELETE FROM public.distributor_leads;
  DELETE FROM public.customers;
  DELETE FROM public.payslips;
  DELETE FROM public.invoices;
  DELETE FROM public.billing_packages;
  DELETE FROM public.employees;
  DELETE FROM public.managed_distributors;
  DELETE FROM public.user_orders;
  DELETE FROM public.orders;
  DELETE FROM public.mlm_members;
  DELETE FROM public.service_centers;

  -- Reassign CMS-author references to admin so non-cascading FKs don't block delete
  UPDATE public.announcements      SET created_by = v_admin WHERE created_by IS NOT NULL AND created_by <> v_admin;
  UPDATE public.products           SET created_by = v_admin WHERE created_by IS NOT NULL AND created_by <> v_admin;
  UPDATE public.training_videos    SET created_by = v_admin WHERE created_by IS NOT NULL AND created_by <> v_admin;
  UPDATE public.training_materials SET created_by = v_admin WHERE created_by IS NOT NULL AND created_by <> v_admin;
  UPDATE public.quizzes            SET created_by = v_admin WHERE created_by IS NOT NULL AND created_by <> v_admin;

  DELETE FROM public.profiles WHERE user_id <> v_admin;
  DELETE FROM public.user_roles WHERE user_id <> v_admin;
  DELETE FROM auth.users WHERE id <> v_admin;
END $$;

SELECT setval('public.mlm_member_code_seq', 1, false);
SELECT setval('public.order_number_seq', 1, false);
SELECT setval('public.service_center_code_seq', 1, false);
SELECT setval('public.invoice_number_seq', 1, false);
SELECT setval('public.employee_code_seq', 1, false);
SELECT setval('public.customer_code_seq', 1, false);

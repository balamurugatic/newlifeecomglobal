// Shared rules for the admin Permanent Delete screen. The backend repeats the
// same confirmation check before anything is removed.
export function normalizeDeleteCode(input: string): string {
  return (input || "").replace(/\s+/g, "").toUpperCase();
}

/** What the admin must type: the Member ID, or DELETE for an account that never got one. */
export function confirmationText(memberCode: string | null | undefined): string {
  return normalizeDeleteCode(memberCode || "") || "DELETE";
}

export function confirmationMatches(typed: string, memberCode: string | null | undefined): boolean {
  const t = normalizeDeleteCode(typed);
  return t.length > 0 && t === confirmationText(memberCode);
}

const LABELS: Record<string, string> = {
  mlm_members: "Team tree position",
  profiles: "Profile",
  user_kyc: "KYC details",
  user_bank_details: "Bank details",
  user_documents: "Uploaded documents",
  user_settings: "Account settings",
  user_login_logs: "Login history",
  notification_events: "Notifications",
  mlm_package_purchases: "Package activations",
  mlm_position_history: "Placement history",
  binary_pv_history: "Own PV history",
  wallets: "Main wallet (empty)",
  repurchase_wallets: "Repurchase wallet (empty)",
  direct_wallets: "Closed referral wallet (empty)",
  affiliate_wallets: "Closed affiliate wallet (empty)",
  star_bonus_status: "Star bonus status",
  weekly_rank_results: "Weekly rank results",
  weekly_report_snapshots: "Weekly report snapshots",
  video_progress: "Training progress",
  quiz_results: "Quiz results",
  webinar_registrations: "Webinar registrations",
  grievance_tickets: "Support tickets",
  fraud_flags: "Review flags",
  popup_analytics: "Popup views",
  direct_seller_onboarding: "Direct seller agreement",
};

export function relatedLabel(table: string): string {
  return LABELS[table] || table.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

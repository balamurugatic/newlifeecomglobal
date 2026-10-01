export const LEGAL_DISCLAIMER =
  "Information and documents provided through this platform are subject to applicable laws, regulatory requirements and internal approval. Legal documents and compliance claims must be reviewed and approved by the Company's authorised legal/compliance professionals before publication.";

export const VERSION_STATUS: Record<string, string> = {
  draft: "Draft",
  legal_review: "Pending Legal Review",
  approved: "Approved",
  published: "Published",
  archived: "Archived",
};

export const DOC_STATUS: Record<string, string> = {
  draft: "Draft",
  pending_legal_review: "Pending Legal Review",
  approved: "Approved",
  archived: "Archived",
};

export const DOC_FOLDERS = [
  "Company", "Direct Selling", "Direct Sellers", "Products", "Manufacturers",
  "FSSAI", "Cosmetics", "GST", "Legal", "Grievances", "Compensation Plan",
];

export const GRIEVANCE_CATEGORIES: Record<string, string> = {
  product: "Product complaint",
  delivery: "Delivery complaint",
  refund: "Refund",
  return: "Return",
  payment: "Payment",
  direct_seller: "Direct Seller complaint",
  commission: "Commission complaint",
  kyc: "KYC",
  account: "Account",
  misleading: "Misleading representation",
  other: "Other",
};

export const GRIEVANCE_STATUS: Record<string, string> = {
  open: "Open",
  under_review: "Under Review",
  info_required: "Additional Information Required",
  resolved: "Resolved",
  rejected: "Rejected with Reason",
  escalated: "Escalated",
  closed: "Closed",
};

/** Phrases that must never appear in published legal content. */
export const BANNED_PHRASES = [
  "government approved",
  "government certified",
  "guaranteed income",
  "guaranteed returns",
  "investment returns guaranteed",
  "earn ₹",
];

export const findBannedPhrases = (text: string) =>
  BANNED_PHRASES.filter((p) => text.toLowerCase().includes(p));

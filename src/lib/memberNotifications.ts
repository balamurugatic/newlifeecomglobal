// Member ID notification helpers used by the Admin panel.
//
// Mirrors the pure logic in supabase/functions/_shared/memberNotifications.ts.
// Keep both in sync so the message an admin previews is the message the
// background service sends.

export interface NotificationPlaceholders {
  member_name: string
  member_id: string
  sponsor_id: string
  registration_date: string
  status: string
}

export type PlaceholderValues = Record<string, string>

const PLACEHOLDER = /\{\{\s*([a-zA-Z_]+)\s*\}\}/g

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

/** Replace {{placeholder}} tokens with values. Unknown tokens become empty. */
export function renderTemplate(template: string, data: Record<string, string>): string {
  return String(template ?? "").replace(PLACEHOLDER, (_match, key: string) => {
    const value = data[String(key).toLowerCase()]
    return value === undefined || value === null ? "" : String(value)
  })
}

/** Free WhatsApp web link — no paid API. 10-digit Indian numbers get the 91 prefix. */
export function buildWhatsAppLink(mobile: string, message: string): string {
  const digits = String(mobile ?? "").replace(/\D/g, "")
  const target = digits.length === 10 ? `91${digits}` : digits
  const text = encodeURIComponent(message)
  return target ? `https://wa.me/${target}?text=${text}` : `https://wa.me/?text=${text}`
}

/** "2026-11-09" -> "09 Nov 2026". Passes through anything unparseable. */
export function formatRegistrationDate(iso?: string | null): string {
  const value = String(iso ?? "").trim()
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (parts) {
    const month = MONTHS[Number(parts[2]) - 1]
    if (month) return `${parts[3]} ${month} ${parts[1]}`
  }
  return value || new Date().toISOString().slice(0, 10)
}

export function notificationPlaceholders(input: {
  memberName: string
  memberCode: string
  sponsorId?: string | null
  registrationDate?: string | null
  status?: string | null
}): PlaceholderValues {
  return {
    member_name: input.memberName,
    member_id: input.memberCode,
    sponsor_id: input.sponsorId || "-",
    registration_date: formatRegistrationDate(input.registrationDate),
    status: input.status || "Active",
  }
}

/** Build the prefilled wa.me link for one recorded notification. */
export function whatsappLinkFor(
  template: string,
  input: {
    mobile: string
    memberName: string
    memberCode: string
    sponsorId?: string | null
    registrationDate?: string | null
    status?: string | null
  },
): string {
  return buildWhatsAppLink(
    input.mobile,
    renderTemplate(template, notificationPlaceholders(input)),
  )
}

import { describe, expect, it } from "vitest"
import {
  renderTemplate,
  buildWhatsAppLink,
  formatRegistrationDate,
  notificationPlaceholders,
  whatsappLinkFor,
  DEFAULT_WELCOME_MESSAGE,
} from "@/lib/memberNotifications"

describe("member ID notification templates", () => {
  it("fills every placeholder from the member record", () => {
    const out = renderTemplate(
      "Name: {{member_name}} | ID: {{member_id}} | Email: {{email}} | Login: {{login_url}} | Sponsor: {{sponsor_id}} | Date: {{registration_date}} | Status: {{status}}",
      notificationPlaceholders({
        memberName: "NATHIYA S",
        memberCode: "NL072745230926",
        email: "nathiya@example.com",
        sponsorId: "NL576046220626",
        registrationDate: "2026-09-23",
        status: "Active",
      }),
    )
    expect(out).toBe(
      "Name: NATHIYA S | ID: NL072745230926 | Email: nathiya@example.com | Login: https://newlifeecom.shop/login | Sponsor: NL576046220626 | Date: 23 Sep 2026 | Status: Active",
    )
  })

  it("fills the official welcome message without adding credentials", () => {
    const message = renderTemplate(
      DEFAULT_WELCOME_MESSAGE,
      notificationPlaceholders({
        memberName: "NATHIYA S",
        memberCode: "NL072745230926",
        email: "nathiya@example.com",
        sponsorId: "NL576046220626",
      }),
    )
    expect(message).toContain("🆔 Member ID: NL072745230926")
    expect(message).toContain("📧 Email: nathiya@example.com")
    expect(message).toContain("🌐 Login Portal: https://newlifeecom.shop/login")
    expect(message).toContain("🤝 Sponsor ID: NL576046220626")
    expect(message.toLowerCase()).not.toContain("password")
  })

  it("leaves unknown placeholders empty instead of printing them", () => {
    expect(renderTemplate("Hi {{member_name}} {{password}}", { member_name: "Jane" })).toBe("Hi Jane ")
  })

  it("builds a free wa.me link with the 91 prefix for 10-digit numbers", () => {
    const link = buildWhatsAppLink("9876543210", "Hello NEWLIFE")
    expect(link.startsWith("https://wa.me/919876543210?text=")).toBe(true)
    expect(decodeURIComponent(link.split("?text=")[1])).toBe("Hello NEWLIFE")
  })

  it("keeps an already international number as typed", () => {
    expect(buildWhatsAppLink("+91 98765 43210", "x").startsWith("https://wa.me/919876543210")).toBe(true)
  })

  it("falls back to a no-number wa.me link when the mobile is missing", () => {
    expect(buildWhatsAppLink("", "x").startsWith("https://wa.me/?text=")).toBe(true)
  })

  it("renders the WhatsApp message for a recorded member", () => {
    const link = whatsappLinkFor("ID: {{member_id}} on {{registration_date}}", {
      mobile: "9876543210",
      memberName: "NATHIYA S",
      memberCode: "NL072745230926",
      sponsorId: "NL576046220626",
      registrationDate: "2026-09-23",
      status: "Active",
    })
    expect(decodeURIComponent(link.split("?text=")[1])).toBe("ID: NL072745230926 on 23 Sep 2026")
  })

  it("formats an ISO date without shifting it across time zones", () => {
    expect(formatRegistrationDate("2026-11-09")).toBe("09 Nov 2026")
    expect(formatRegistrationDate("not-a-date")).toBe("not-a-date")
  })
})

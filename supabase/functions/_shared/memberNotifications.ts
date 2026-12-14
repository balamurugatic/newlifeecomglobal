// Shared helper: record and deliver the per-Member-ID notification.
//
// One row per Member ID in public.notification_events (unique event_key prevents
// duplicates), one automatic email through Lovable-managed email delivery, and a
// free wa.me link built from the admin-editable WhatsApp template.
//
// This module never throws: member registration must succeed even when
// notification delivery fails.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendTemplateEmail } from "./transactional-email-templates/send-email.ts";
import { writeEmailSendLog } from "./emailSendLog.ts";

type Supa = ReturnType<typeof createClient>;

export interface MemberNotificationInput {
  memberCode: string;
  userId?: string | null;
  memberName: string;
  email: string;
  mobile: string;
  sponsorId?: string | null;
  /** ISO date (YYYY-MM-DD). Defaults to today. */
  registrationDate?: string | null;
  status?: string | null;
}

export interface MemberNotificationResult {
  eventKey: string;
  memberCode: string;
  waLink: string;
  emailStatus: "sent" | "failed" | "skipped";
  whatsappStatus: "ready" | "skipped";
  error?: string;
}

export interface NotificationSettings {
  email_enabled: boolean;
  whatsapp_enabled: boolean;
  email_subject: string;
  email_body: string;
  whatsapp_template: string;
}

const PLACEHOLDER = /\{\{\s*([a-zA-Z_]+)\s*\}\}/g;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export const MEMBER_LOGIN_URL = "https://newlifeecom.shop/login";
export const DEFAULT_WELCOME_SUBJECT = "Welcome to NEWLIFE GLOBAL – Your Journey Begins!";
export const DEFAULT_EMAIL_BODY =
  "Hi {{member_name}}!\n\n" +
  "Congratulations! Your NEWLIFE Distributor Account has been successfully activated. 🚀\n\n" +
  "✨ Your journey towards Growth & Success starts here!";
export const DEFAULT_WELCOME_MESSAGE =
  "🎉 WELCOME TO NEWLIFE GLOBAL! 🌍\n\n" +
  "Hi {{member_name}}!\n\n" +
  "Congratulations! Your NEWLIFE Distributor Account has been successfully activated. 🚀\n\n" +
  "🆔 Member ID: {{member_id}}\n" +
  "📧 Email: {{email}}\n" +
  "🌐 Login Portal: {{login_url}}\n" +
  "🤝 Sponsor ID: {{sponsor_id}}\n\n" +
  "✨ Your journey towards Growth & Success starts here!\n\n" +
  "💚 Dream Big. Grow Together. Achieve More.\n\n" +
  "**NEWLIFE GLOBAL**\n" +
  "*Your Growth Is Our Mission.* 🚀";
export const DEFAULT_CREDENTIAL_MESSAGE =
  "🔐 NEWLIFE – YOUR LOGIN CREDENTIALS\n\n" +
  "Hi {{member_name}},\n\n" +
  "Your NEWLIFE account login details are ready.\n\n" +
  "🆔 Member ID: {{member_id}}\n" +
  "🔑 Password: {{password}}\n" +
  "🌐 Login: {{login_url}}\n\n" +
  "Please keep your login credentials secure and change this temporary password at first login.\n\n" +
  "Welcome to NEWLIFE GLOBAL!";

export const DEFAULT_SETTINGS: NotificationSettings = {
  email_enabled: true,
  whatsapp_enabled: true,
  email_subject: DEFAULT_WELCOME_SUBJECT,
  email_body: DEFAULT_EMAIL_BODY,
  whatsapp_template: DEFAULT_WELCOME_MESSAGE,
};

/** Replace {{placeholder}} tokens with values. Unknown tokens become empty. */
export function renderTemplate(template: string, data: Record<string, string>): string {
  return String(template ?? "").replace(PLACEHOLDER, (_match, key: string) => {
    const value = data[String(key).toLowerCase()];
    return value === undefined || value === null ? "" : String(value);
  });
}

/** Free WhatsApp web link — no paid API. 10-digit Indian numbers get the 91 prefix. */
export function buildWhatsAppLink(mobile: string, message: string): string {
  const digits = String(mobile ?? "").replace(/\D/g, "");
  const target = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(message);
  return target ? `https://wa.me/${target}?text=${text}` : `https://wa.me/?text=${text}`;
}

/** "2026-11-09" -> "09 Nov 2026". Passes through anything unparseable. */
export function formatRegistrationDate(iso?: string | null): string {
  const value = String(iso ?? "").trim();
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (parts) {
    const month = MONTHS[Number(parts[2]) - 1];
    if (month) return `${parts[3]} ${month} ${parts[1]}`;
  }
  return value || new Date().toISOString().slice(0, 10);
}

export function notificationPlaceholders(
  input: MemberNotificationInput,
): Record<string, string> {
  return {
    member_name: input.memberName,
    member_id: input.memberCode,
    email: input.email,
    login_url: MEMBER_LOGIN_URL,
    sponsor_id: input.sponsorId || "-",
    registration_date: formatRegistrationDate(input.registrationDate),
    status: input.status || "Active",
  };
}

/** Build the same free WhatsApp message shown in Admin and registration receipts. */
export function buildMemberWhatsAppLink(
  input: MemberNotificationInput,
  template = DEFAULT_SETTINGS.whatsapp_template,
): string {
  return buildWhatsAppLink(
    input.mobile,
    renderTemplate(template, notificationPlaceholders(input)),
  );
}

export function credentialPlaceholders(
  input: MemberNotificationInput,
  temporaryPassword: string,
): Record<string, string> {
  return {
    member_name: input.memberName,
    member_id: input.memberCode,
    password: temporaryPassword,
    login_url: MEMBER_LOGIN_URL,
  };
}

/** Separate credentials-only wa.me message; never reused for the welcome. */
export function buildMemberCredentialsWhatsAppLink(
  input: MemberNotificationInput,
  temporaryPassword: string,
): string {
  return buildWhatsAppLink(
    input.mobile,
    renderTemplate(
      DEFAULT_CREDENTIAL_MESSAGE,
      credentialPlaceholders(input, temporaryPassword),
    ),
  );
}

async function loadSettings(admin: Supa): Promise<NotificationSettings> {
  const { data, error } = await admin
    .from("notification_settings")
    .select("email_enabled,whatsapp_enabled,email_subject,email_body,whatsapp_template")
    .eq("id", true)
    .maybeSingle();
  if (error || !data) return DEFAULT_SETTINGS;
  return {
    email_enabled: data.email_enabled ?? true,
    whatsapp_enabled: data.whatsapp_enabled ?? true,
    email_subject: data.email_subject || DEFAULT_SETTINGS.email_subject,
    email_body: data.email_body || DEFAULT_SETTINGS.email_body,
    whatsapp_template: data.whatsapp_template || DEFAULT_SETTINGS.whatsapp_template,
  };
}

async function markEmail(
  admin: Supa,
  eventId: string,
  status: "sent" | "failed",
  attempts: number,
  errorText: string | null,
) {
  await admin
    .from("notification_events")
    .update({
      email_status: status,
      email_attempts: attempts,
      email_error: errorText,
      email_sent_at: status === "sent" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", eventId);
}

/**
 * Send the Member ID email and record the final delivery outcome.
 * Shared by the first send (from registration) and admin retries.
 */
export async function sendMemberIdEmail(
  admin: Supa,
  settings: NotificationSettings,
  placeholders: Record<string, string>,
  recipientEmail: string,
  idempotencyKey: string,
): Promise<{ ok: boolean; error?: string }> {
  const templateName = "member-id-registration";
  const body = renderTemplate(settings.email_body, placeholders);
  try {
    const result = await sendTemplateEmail(templateName, recipientEmail, {
      idempotencyKey,
      templateData: {
        subject: settings.email_subject,
        body,
        ...placeholders,
      },
    });

    if (result.sent) {
      await writeEmailSendLog(admin, { templateName, recipientEmail, status: "sent" });
      return { ok: true };
    }

    if (result.reason === "recipient_suppressed") {
      await writeEmailSendLog(admin, { templateName, recipientEmail, status: "suppressed" });
      return { ok: false, error: "email_suppressed" };
    }

    const message = "Email send was not completed";
    await writeEmailSendLog(admin, { templateName, recipientEmail, status: "failed", errorMessage: message });
    return { ok: false, error: message };
  } catch (e: any) {
    const message = e?.message || String(e);
    await writeEmailSendLog(admin, {
      templateName,
      recipientEmail,
      status: "failed",
      errorMessage: message.slice(0, 1000),
    });
    return { ok: false, error: message };
  }
}

/**
 * Record one notification per Member ID and send its email.
 * Never throws — returns the outcome so callers can keep going.
 */
export async function recordMemberNotification(
  admin: Supa,
  input: MemberNotificationInput,
): Promise<MemberNotificationResult> {
  const eventKey = `member-registration:${input.memberCode}`;
  const placeholders = notificationPlaceholders(input);

  let settings: NotificationSettings;
  try {
    settings = await loadSettings(admin);
  } catch {
    settings = DEFAULT_SETTINGS;
  }

  const waLink = buildMemberWhatsAppLink(input, settings.whatsapp_template);
  const whatsappStatus: "ready" | "skipped" = settings.whatsapp_enabled ? "ready" : "skipped";

  // Duplicate prevention: the unique event_key means a retry of the same
  // Member ID never creates a second notification.
  const { data: inserted, error: insertError } = await admin
    .from("notification_events")
    .insert({
      event_key: eventKey,
      member_code: input.memberCode,
      user_id: input.userId ?? null,
      member_name: input.memberName,
      email: input.email,
      mobile: input.mobile,
      sponsor_id: input.sponsorId ?? null,
      registration_date: input.registrationDate || new Date().toISOString().slice(0, 10),
      member_status: (input.status || "active").toLowerCase(),
      email_status: settings.email_enabled ? "pending" : "skipped",
      whatsapp_status: whatsappStatus,
    })
    .select("id")
    .maybeSingle();

  if (insertError || !inserted) {
    return {
      eventKey,
      memberCode: input.memberCode,
      waLink,
      emailStatus: "skipped",
      whatsappStatus,
      error: insertError?.message || "Notification already recorded",
    };
  }

  if (!settings.email_enabled) {
    return { eventKey, memberCode: input.memberCode, waLink, emailStatus: "skipped", whatsappStatus };
  }

  const result = await sendMemberIdEmail(
    admin,
    settings,
    placeholders,
    input.email,
    eventKey,
  );

  await markEmail(admin, inserted.id, result.ok ? "sent" : "failed", 1, result.ok ? null : result.error ?? "Unknown error");

  return {
    eventKey,
    memberCode: input.memberCode,
    waLink,
    emailStatus: result.ok ? "sent" : "failed",
    whatsappStatus,
    error: result.error,
  };
}

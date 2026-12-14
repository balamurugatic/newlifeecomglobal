// Deliver the separate temporary-credential notification after the welcome.
// The password is used only in memory for the email and wa.me link. History and
// delivery logs contain statuses and member details, never the password.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendTemplateEmail } from "./transactional-email-templates/send-email.ts";
import { writeEmailSendLog } from "./emailSendLog.ts";
import {
  buildMemberCredentialsWhatsAppLink,
  type MemberNotificationInput,
} from "./memberNotifications.ts";

type Supa = ReturnType<typeof createClient>;

export interface CredentialNotificationResult {
  eventKey: string;
  waLink: string;
  emailStatus: "sent" | "failed" | "skipped";
  whatsappStatus: "ready" | "skipped";
  error?: string;
}

export const credentialEventKey = (memberCode: string) => `member-credentials:${memberCode}`;

export async function recordMemberCredentialsNotification(
  admin: Supa,
  input: MemberNotificationInput,
  temporaryPassword: string,
): Promise<CredentialNotificationResult> {
  const eventKey = credentialEventKey(input.memberCode);
  const waLink = buildMemberCredentialsWhatsAppLink(input, temporaryPassword);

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
      email_status: "pending",
      whatsapp_status: "ready",
    })
    .select("id")
    .maybeSingle();

  if (insertError || !inserted) {
    return {
      eventKey,
      waLink,
      emailStatus: "skipped",
      whatsappStatus: "ready",
      error: insertError?.message || "Credential notification already recorded",
    };
  }

  let status: "sent" | "failed" = "sent";
  let errorText: string | null = null;
  try {
    const result = await sendTemplateEmail("member-login-credentials", input.email, {
      idempotencyKey: eventKey,
      essential: true,
      templateData: {
        member_name: input.memberName,
        member_id: input.memberCode,
        password: temporaryPassword,
        login_url: "https://newlifeecom.shop/login",
      },
    });
    if (result.sent) {
      await writeEmailSendLog(admin, {
        templateName: "member-login-credentials",
        recipientEmail: input.email,
        status: "sent",
      });
    } else {
      status = "failed";
      errorText = result.reason === "recipient_suppressed" ? "email_suppressed" : "Email send was not completed";
      await writeEmailSendLog(admin, {
        templateName: "member-login-credentials",
        recipientEmail: input.email,
        status: result.reason === "recipient_suppressed" ? "suppressed" : "failed",
        errorMessage: errorText,
      });
    }
  } catch (error: any) {
    status = "failed";
    errorText = error?.message || String(error);
    await writeEmailSendLog(admin, {
      templateName: "member-login-credentials",
      recipientEmail: input.email,
      status: "failed",
      errorMessage: errorText.slice(0, 1000),
    });
  }

  await admin.from("notification_events").update({
    email_status: status,
    email_attempts: 1,
    email_error: errorText,
    email_sent_at: status === "sent" ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq("id", inserted.id);

  return {
    eventKey,
    waLink,
    emailStatus: status,
    whatsappStatus: "ready",
    error: errorText ?? undefined,
  };
}

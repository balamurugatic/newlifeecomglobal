// Records the same final delivery outcomes the legacy sender wrote.
// Logging never changes the send result: failures are logged and swallowed.

type EmailLogClient = {
  from: (table: string) => any
}

type EmailOutcome = {
  templateName: string
  recipientEmail: string
  status: 'sent' | 'suppressed' | 'failed'
  errorMessage?: string | null
  messageId?: string | null
}

export async function writeEmailSendLog(
  admin: EmailLogClient,
  outcome: EmailOutcome,
): Promise<void> {
  const { error } = await admin.from('email_send_log').insert({
    message_id: outcome.messageId ?? null,
    template_name: outcome.templateName,
    recipient_email: outcome.recipientEmail,
    status: outcome.status,
    error_message: outcome.errorMessage ?? null,
  })

  if (error) {
    console.error('Failed to record email delivery outcome', {
      code: error.code,
      message: error.message,
      templateName: outcome.templateName,
      status: outcome.status,
    })
  }
}

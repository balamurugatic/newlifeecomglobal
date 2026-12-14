import { createEmailWebhookHandler } from 'npm:@lovable.dev/email-js@0.17.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

type SuppressionEvent = {
  eventId: string
  recipient: string
  messageId?: string
  reason: 'bounce' | 'complaint' | 'unsubscribe'
  status: 'bounced' | 'complained' | 'suppressed'
  errorMessage: string
}

async function recordSuppression(event: SuppressionEvent): Promise<void> {
  const email = event.recipient.toLowerCase()

  // A redelivered event must not append a second history row. The event ID is
  // metadata only; it never participates in send or suppression decisions.
  const { data: existing, error: existingError } = await admin
    .from('email_send_log')
    .select('id')
    .eq('metadata->>event_id', event.eventId)
    .maybeSingle()

  if (existingError) {
    console.error('Failed to check email event history', {
      code: existingError.code,
      message: existingError.message,
      event_id: event.eventId,
    })
    throw new Error('Failed to check email event history')
  }
  if (existing) return

  const { error: suppressError } = await admin
    .from('suppressed_emails')
    .upsert(
      {
        email,
        reason: event.reason,
        metadata: null,
      },
      { onConflict: 'email' },
    )

  if (suppressError) {
    console.error('Failed to record email suppression', {
      code: suppressError.code,
      message: suppressError.message,
      event_id: event.eventId,
    })
    throw new Error('Failed to record email suppression')
  }

  const { error: insertError } = await admin
    .from('email_send_log')
    .insert({
      message_id: event.messageId ?? null,
      template_name: 'system',
      recipient_email: email,
      status: event.status,
      error_message: event.errorMessage,
      metadata: { event_id: event.eventId },
    })

  if (insertError) {
    console.error('Failed to record email event history', {
      code: insertError.code,
      message: insertError.message,
      event_id: event.eventId,
    })
    throw new Error('Failed to record email event history')
  }

  console.log('Email delivery event processed', { event_id: event.eventId })
}

const handler = createEmailWebhookHandler({
  apiKey: Deno.env.get('LOVABLE_API_KEY')!,
  on: {
    'email.bounced': async (event) => {
      await recordSuppression({
        eventId: event.event_id,
        recipient: event.data.recipient,
        messageId: event.data.message_id,
        reason: 'bounce',
        status: 'bounced',
        errorMessage: 'Permanent bounce — email address is invalid or rejected',
      })
    },
    'email.complaint': async (event) => {
      await recordSuppression({
        eventId: event.event_id,
        recipient: event.data.recipient,
        messageId: event.data.message_id,
        reason: 'complaint',
        status: 'complained',
        errorMessage: 'Spam complaint — recipient marked email as spam',
      })
    },
    'email.unsubscribed': async (event) => {
      await recordSuppression({
        eventId: event.event_id,
        recipient: event.data.recipient,
        messageId: event.data.message_id,
        reason: 'unsubscribe',
        status: 'suppressed',
        errorMessage: 'Recipient unsubscribed',
      })
    },
  },
})

Deno.serve((req) => handler(req))

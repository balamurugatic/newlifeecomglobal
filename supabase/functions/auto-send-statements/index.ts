// Cron entry point: reads statement_settings and, if auto-send is enabled
// and it hasn't run this period yet, emails statements to all members.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { getCaller } from '../_shared/caller.ts'

Deno.serve(async (req) => {
  const caller = await getCaller(req)
  if (!caller.internal && !caller.isAdmin) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { 'Content-Type': 'application/json' } })
  }
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(supabaseUrl, serviceKey)

  const { data: s } = await admin.from('statement_settings').select('*').limit(1).maybeSingle()
  if (!s) return new Response(JSON.stringify({ ok: true, reason: 'no_settings' }))

  const now = new Date()
  const results: Record<string, unknown> = {}

  const shouldRunWeekly = () => {
    if (!s.auto_email_weekly) return false
    if (now.getDay() !== 1) return false // Monday
    if (!s.last_weekly_run_at) return true
    const last = new Date(s.last_weekly_run_at)
    return (now.getTime() - last.getTime()) > 6 * 24 * 3600 * 1000
  }
  const shouldRunMonthly = () => {
    if (!s.auto_email_monthly) return false
    if (now.getDate() !== 1) return false // 1st of month
    if (!s.last_monthly_run_at) return true
    const last = new Date(s.last_monthly_run_at)
    return (now.getTime() - last.getTime()) > 27 * 24 * 3600 * 1000
  }

  if (shouldRunWeekly()) {
    const { data } = await admin.functions.invoke('send-statement-email', { body: { period: 'weekly', allMembers: true } })
    await admin.from('statement_settings').update({ last_weekly_run_at: now.toISOString() }).eq('id', s.id)
    results.weekly = data
  }
  if (shouldRunMonthly()) {
    const { data } = await admin.functions.invoke('send-statement-email', { body: { period: 'monthly', allMembers: true } })
    await admin.from('statement_settings').update({ last_monthly_run_at: now.toISOString() }).eq('id', s.id)
    results.monthly = data
  }

  return new Response(JSON.stringify({ ok: true, ...results }), { headers: { 'Content-Type': 'application/json' } })
})

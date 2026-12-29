import { getCaller } from "../_shared/caller.ts";
// Compute a member's income totals for a period and email the statement.
// Called on-demand by admin and by the scheduled cron auto-sender.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'
import { writeEmailSendLog } from '../_shared/emailSendLog.ts'

const fmtINR = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const fmtDate = (d: Date) => {
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}/${d.getFullYear()}`
}

// deno-lint-ignore no-explicit-any
async function getRange(period: 'weekly' | 'monthly', admin: any): Promise<{ start: Date; end: Date; label?: string }> {
  const now = new Date()
  if (period === 'monthly') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)
    return { start, end }
  }
  // Last completed business week in India dates; the week rule lives in the business_week_* database helpers.
  const today = new Date(now.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10)
  const cur = await admin.rpc('business_week_start', { p_day: today })
  if (cur.error || !cur.data) throw new Error('Could not resolve the business week')
  const prev = new Date(`${cur.data}T00:00:00Z`); prev.setUTCDate(prev.getUTCDate() - 1)
  const prevDay = prev.toISOString().slice(0, 10)
  const [s, e] = await Promise.all([
    admin.rpc('business_week_start', { p_day: prevDay }), admin.rpc('business_week_end', { p_day: prevDay }),
  ])
  if (s.error || e.error || !s.data || !e.data) throw new Error('Could not resolve the business week')
  const dmy = (d: string) => d.split('-').reverse().join('/')
  return { start: new Date(`${s.data}T00:00:00+05:30`), end: new Date(`${e.data}T23:59:59+05:30`), label: `${dmy(s.data)} to ${dmy(e.data)}` }
}

const isPair = (t: string) => /match|pair/i.test(t || '')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  {
    const caller = await getCaller(req);
    if (!caller.internal && !caller.isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(supabaseUrl, serviceKey)

  try {
    const body = await req.json().catch(() => ({}))
    const period: 'weekly' | 'monthly' = body.period === 'monthly' ? 'monthly' : 'weekly'
    const userIds: string[] | undefined = body.userIds
    const allMembers: boolean = !!body.allMembers

    let targets: string[] = []
    if (userIds?.length) {
      targets = userIds
    } else if (allMembers) {
      const { data } = await admin.from('mlm_members').select('user_id')
      targets = (data || []).map((r: any) => r.user_id).filter(Boolean)
    } else {
      return new Response(JSON.stringify({ error: 'userIds or allMembers required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { start, end, label } = await getRange(period, admin)
    const periodLabel = label ?? `${fmtDate(start)} to ${fmtDate(end)}`
    const reportType = period === 'monthly' ? 'Monthly' : 'Weekly'
    const dashboardUrl = 'https://newlifeecom.shop/dashboard/reports'

    let sent = 0, skipped = 0, failed = 0
    const errors: any[] = []

    for (const uid of targets) {
      try {
        const [{ data: profile }, { data: member }, { data: inc }, { data: authUser }] = await Promise.all([
          admin.from('profiles').select('full_name').eq('user_id', uid).maybeSingle(),
          admin.from('mlm_members').select('member_code').eq('user_id', uid).maybeSingle(),
          admin.from('mlm_income').select('amount,type').eq('user_id', uid).gte('created_at', start.toISOString()).lte('created_at', end.toISOString()),
          admin.auth.admin.getUserById(uid),
        ])

        const email = authUser?.user?.email
        if (!email) { skipped++; continue }

        const pairIncome = (inc || []).filter((i: any) => isPair(i.type)).reduce((s: number, i: any) => s + Number(i.amount), 0)
        const teamIncome = (inc || []).filter((i: any) => !isPair(i.type)).reduce((s: number, i: any) => s + Number(i.amount), 0)
        const total = pairIncome + teamIncome

        const idempotencyKey = `stmt-${period}-${uid}-${start.toISOString().slice(0, 10)}`

        try {
          const result = await sendTemplateEmail('income-statement', email, {
            idempotencyKey,
            templateData: {
              memberName: (profile as any)?.full_name || 'Member',
              memberCode: (member as any)?.member_code || '',
              periodLabel,
              reportType,
              pairIncome: fmtINR(pairIncome),
              teamIncome: fmtINR(teamIncome),
              totalIncome: fmtINR(total),
              dashboardUrl,
            },
          })

          if (result.sent) {
            await writeEmailSendLog(admin, {
              templateName: 'income-statement',
              recipientEmail: email,
              status: 'sent',
            })
            sent++
          } else if (result.reason === 'recipient_suppressed') {
            await writeEmailSendLog(admin, {
              templateName: 'income-statement',
              recipientEmail: email,
              status: 'suppressed',
            })
            skipped++
          } else {
            const message = 'Email send was not completed'
            await writeEmailSendLog(admin, {
              templateName: 'income-statement',
              recipientEmail: email,
              status: 'failed',
              errorMessage: message,
            })
            failed++
            errors.push({ uid, error: message })
          }
        } catch (e) {
          const message = (e as Error).message || String(e)
          await writeEmailSendLog(admin, {
            templateName: 'income-statement',
            recipientEmail: email,
            status: 'failed',
            errorMessage: message.slice(0, 1000),
          })
          failed++
          errors.push({ uid, error: message })
        }
      } catch (e) {
        failed++; errors.push({ uid, error: (e as Error).message })
      }
    }

    return new Response(JSON.stringify({ sent, skipped, failed, total: targets.length, errors: errors.slice(0, 10) }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

# Gap-Fill Plan: CRM + i18n + Admin Security

Existing app stays on Vite + React + Tailwind + Supabase. No data wipe, no rewrite. Three focused workstreams.

---

## 1. Lead Management & CRM Pipeline

Extend existing `distributor_leads` / `prospects` / `follow_ups` tables instead of duplicating.

**Database (new migration)**
- New table `crm_leads` for unified leads across sources:
  - source (`facebook` | `google` | `whatsapp` | `manual` | `website`)
  - name, mobile, email, city, interest (`mlm` | `product` | `realestate`)
  - assigned_to (admin user_id)
  - status (`new` | `contacted` | `interested` | `not_interested` | `converted` | `dropped`)
  - score (1–5), next_followup_at, last_contacted_at, notes, utm fields, raw_payload jsonb
- New table `crm_lead_activities` (timeline): lead_id, type (`call`|`whatsapp`|`note`|`status_change`|`meeting`), payload, created_by
- RLS: admins full access; assignee read/write own leads. GRANTs for authenticated + service_role.
- Edge function `lead-webhook` (public, verify_jwt=false) — accepts FB Lead Ads / Google Forms / WhatsApp / manual POSTs with HMAC secret, normalizes into `crm_leads`.

**Frontend (admin)**
- `/admin/crm/leads` — kanban + table toggle, filters (source/status/assignee/date), bulk assign.
- `/admin/crm/leads/:id` — detail drawer: contact, timeline, quick actions (Call via tel:, WhatsApp via wa.me, Email, Schedule follow-up, Convert → creates `mlm_members` draft or `customers`).
- `/admin/crm/followups` — today / overdue / upcoming with quick complete.
- Add nav entries in `AdminLayout`.

---

## 2. Multi-Language (EN / TA / HI)

- Add `react-i18next` + `i18next-browser-languagedetector`.
- Folder `src/i18n/` with `en.json`, `ta.json`, `hi.json` + `index.ts` init.
- Language switcher dropdown in `TopBar` and admin sidebar footer; persisted to localStorage + `profiles.language`.
- Wrap high-traffic surfaces first: Navbar, TopBar, Hero, Footer, Login/Signup, User Dashboard summary, Admin sidebar labels. Page-by-page rollout afterwards — full translation of every page is out of scope for this turn.
- Add `lang` attribute update on `<html>` when language changes; SEO `hreflang` tags in `SEO.tsx`.

---

## 3. Admin Security Hardening

**2FA (TOTP)**
- New table `admin_2fa`: user_id, secret (encrypted at rest via pgsodium-style — store base32 secret, gated by RLS to self+service_role only), enabled, backup_codes (hashed), verified_at.
- Edge functions: `admin-2fa-setup` (generate secret + QR otpauth URL), `admin-2fa-verify` (verify code, set enabled), `admin-2fa-challenge` (verify on login).
- Frontend: `/admin/security/2fa` enrollment page (QR + 6-digit input + backup codes download). Login flow: after password, if 2FA enabled → challenge step before granting session marker `admin_2fa_passed` (sessionStorage flag + server-side check stored as recent verified_at).
- `AdminLayout` gate: require `admin_2fa_passed` within last 12h, else redirect to challenge.

**Activity / Audit logs**
- Reuse existing `admin_activity_logs` table; add helper `log_admin_action(action, target_type, target_id, meta jsonb)` SECURITY DEFINER.
- Wire into key admin mutations (user create/edit/suspend, KYC approve/reject, payout approve/reject, E-PIN generate/transfer, settings change).
- `/admin/security/audit` page — searchable, filterable timeline with CSV export.

**IP allowlist**
- New table `admin_ip_allowlist`: cidr (text), label, enabled, created_by.
- `/admin/security/ip-allowlist` page (CRUD).
- Edge function `admin-ip-check` called from `AdminLogin` and on session restore — compares request `x-forwarded-for` against allowlist; if allowlist non-empty and IP not matched → block. Failsafe: if zero rows configured → unrestricted.

---

## Out of scope (explicitly not built this turn)
- Real Estate module
- Push notifications, SMS API integration
- AI insights dashboard
- Next.js migration (not supported on Lovable)
- Translating every existing page string (only nav + auth + key surfaces this pass)

---

## Files (high-level)
- `supabase/migrations/*` — CRM tables, 2FA table, IP allowlist, audit helper
- `supabase/functions/lead-webhook/`, `admin-2fa-setup/`, `admin-2fa-verify/`, `admin-2fa-challenge/`, `admin-ip-check/`
- `src/pages/AdminCrmLeads.tsx`, `AdminCrmLeadDetail.tsx`, `AdminCrmFollowups.tsx`
- `src/pages/AdminSecurity2FA.tsx`, `AdminSecurityAudit.tsx`, `AdminSecurityIpAllowlist.tsx`
- `src/pages/Admin2FAChallenge.tsx`
- `src/i18n/{index.ts,en.json,ta.json,hi.json}`, `src/components/LanguageSwitcher.tsx`
- Edits: `src/main.tsx` (i18n init), `AdminLayout.tsx` (nav + 2FA gate), `AdminLogin.tsx` (2FA + IP check), `TopBar.tsx`, `Navbar.tsx`, `Footer.tsx`, `SEO.tsx`, `App.tsx` routes.

Approve to proceed; on approval I'll ship migrations first, then functions, then UI.

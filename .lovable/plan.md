# Modern Minimal Admin Panel Redesign

Rebuild the admin experience with a clean, professional, ERP-style UI. No gradients, no glassmorphism — white surfaces, green (#16A34A) accent, soft shadows, 8px rounded cards.

## Design tokens (index.css)

Add a scoped `.admin-shell` block so the redesign doesn't disturb the public website:
- Background: `#F9FAFB` app, `#FFFFFF` cards
- Primary: `#16A34A` (green-600), hover `#15803D`
- Text: `#111827` primary, `#6B7280` muted
- Border: `#E5E7EB`
- Radius: 8px
- Shadow: `0 1px 2px rgba(16,24,40,.04), 0 1px 3px rgba(16,24,40,.06)`
- Font: keep Inter

## Layout shell

Rewrite `src/components/admin/AdminLayout.tsx`:
- **Left Sidebar** (240px, collapsible to icon-only on mobile via Sheet)
  - Logo + "NEWLIFE Admin"
  - 13 nav items (Dashboard, Products, Packages, PV Settings, Commission Settings, Income Plans, Users, Orders, Wallet, Withdrawals, Reports, KYC, Settings)
  - Active state: light green bg (`#F0FDF4`), green text, 3px left border
- **Top Header** (56px)
  - Mobile hamburger, page title (from route), right side: search, notifications icon, admin avatar + name
- **Content area**: max-width fluid, 24px padding, `#F9FAFB` bg

## Reusable primitives

Create `src/components/admin/ui/`:
- `PageHeader.tsx` — title, subtitle, right-side action slot (e.g. "Add Product")
- `StatCard.tsx` — label, value, small delta (dashboard cards)
- `DataTable.tsx` — wraps shadcn Table with:
  - Search input (left)
  - Filter dropdown slot
  - Export buttons (Excel, CSV, PDF) using existing `src/lib/exportUtils.ts` (+ add CSV helper)
  - Pagination (page size 10/25/50)
- `FormRow.tsx` — 2-column responsive form grid + large inputs (h-11) + large primary Save button

## Pages

Route all under `/admin/*`. Reuse existing data hooks where present; only swap the presentation layer.

1. **Dashboard** (`/admin`) — 4 stat cards (Users, Orders today, Revenue, Pending KYC) + recent orders table. Rewrite `AdminDashboard.tsx` shell only.
2. **Products** (`/admin/products`) — new page. Table: Name, MRP, DP Price, PV, Status, Edit/Delete + "Add Product" modal.
3. **Packages** (`/admin/packages`) — rework `AdminPackages.tsx`. Table columns as spec'd (Amount, Total PV, Included Products, Binary Eligibility, Pair/Referral/Leadership, Status).
4. **PV Settings** (`/admin/pv-settings`) — new page. Simple form listing products with editable PV input + single Save.
5. **Commission Settings** (`/admin/commission-settings`) — rework `AdminMlmCommission.tsx` as clean 2-col form with 7 fields + Save.
6. **Income Plans** (`/admin/income-plans`) — new page linking to Packages/Positions/Slabs in card grid.
7. **Users** (`/admin/users`) — restyle existing `AdminUsers.tsx` with new DataTable.
8. **Orders** (`/admin/orders`) — restyle existing.
9. **Wallet** (`/admin/wallet`) — restyle `AdminRepurchaseWallet.tsx` presentation.
10. **Withdrawals** (`/admin/withdrawals`) — restyle `AdminPayoutManagement.tsx`.
11. **Reports** (`/admin/reports`) — restyle `AdminReports.tsx` as card grid of report shortcuts.
12. **KYC** (`/admin/kyc`) — restyle `AdminKYC.tsx`.
13. **Settings** (`/admin/settings`) — restyle `AdminSettings.tsx`.

## Scope guardrails

- **UI only.** No changes to RPCs, RLS, or business logic.
- Keep existing routes working; add aliases where new URLs are introduced.
- Existing admin pages not listed above (MLM Tree, E-PINs, CMS, Security, etc.) remain accessible via a "More" section in the sidebar — not redesigned this pass.
- Public site (`/`, `/shop`, user dashboard) untouched.

## Deliverable order

1. Design tokens + shell (`AdminLayout` + primitives) — biggest visual win first.
2. Products + Packages + PV Settings + Commission Settings (the newly-specced pages).
3. Restyle Users / Orders / Wallet / Withdrawals / Reports / KYC / Settings.
4. Dashboard + Income Plans landing.

After you approve I'll ship in this order.

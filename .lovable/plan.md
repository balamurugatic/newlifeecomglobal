# Unified Package Master — ERP Redesign

This is a large redesign. To keep it safe (100k+ existing rows, live commissions, live E-PINs) I'll do it in ordered phases. Each phase is independently deployable and reversible.

## Guiding principles

- **One source of truth per concept.** One `products` table, one `packages` table, one `package_items` join, one `invoices` table, one PV engine.
- **No data loss.** Existing `mlm_packages`, `billing_packages`, `mlm_package_products`, `billing_package_items` are migrated into the new schema, not dropped. Legacy tables are renamed to `_legacy_*` and read-only until the app is fully cut over.
- **PV comes only from `packages.total_pv`.** Every RPC (`get_package_pv`, `process_pv_matching`, `credit_pv_to_tree`, `process_pair_matching_v2`) is updated to read from the unified table.
- **All three registration flows share one component** (`PackagePicker` with PV → Combo two-step) and one server function (`register_member_with_package`) that atomically: creates auth user + profile + KYC shell → places in binary tree → generates GST invoice → allocates PV → credits commissions.

## Phase 1 — Schema unification (migration)

New / updated tables:

- `public.products` — Name, SKU, Category, Brand, HSN, MRP, DP, GST %, PV, Stock, Image, Status. (Extends existing `products` table; add missing columns: `sku`, `brand`, `hsn_code`, `dp_price`, `gst_percent`, `pv`.)
- `public.packages` — replaces `mlm_packages` + `billing_packages`. Columns: `id, name, category (enum), image_url, description, total_pv, total_mrp, total_dp, gst_percent, gst_amount, invoice_amount, active, sort_order, created_at, updated_at`. Category enum: `health_care | personal_care | garments | grocery | wellness | beauty | other`.
- `public.package_items` — `id, package_id, product_id, quantity, unit_mrp, unit_dp, unit_pv, gst_percent, gst_amount, line_total`.
- `public.invoices` + `public.invoice_items` — already exist; ensure FK to `packages` + `products` and add `package_id` column.
- Deprecate: `mlm_package_products`, `billing_package_items`, `billing_packages`, `mlm_packages` → renamed to `_legacy_*` with SELECT-only grants for the migration window.

Server-side triggers auto-recalculate package totals (`total_mrp`, `total_dp`, `total_pv`, `gst_amount`, `invoice_amount`) whenever `package_items` change. No manual PV entry anywhere.

RLS: public SELECT on active packages/products; INSERT/UPDATE/DELETE admin-only via `has_role`.

Backfill script inside the same migration copies every row from `mlm_packages` + `mlm_package_products` (and `billing_packages` where distinct) into `packages` + `package_items`.

## Phase 2 — Admin UI

- **New page `AdminPackageMaster.tsx`** at `/admin/packages` (replaces `AdminPackages`, `AdminMlmPackages`, `AdminBillingPackages`). ERP layout: DataTable with search + category filter + PV filter + Export. Row edit opens a full-page editor with:
  - Header form: Name, Category, Image, Description, Status.
  - Products sub-table: add/remove rows from `products` autocomplete; live totals footer (Total MRP, Total DP, Total PV, GST, Invoice Total).
  - GST % field with auto-calculated GST Amount and Invoice Amount.
- **New page `AdminProductMaster.tsx`** at `/admin/products` — replaces existing scattered product pages with one clean ERP list + editor including SKU/HSN/Brand/GST/PV/Stock.
- Sidebar: rename "Products" → "Product Master", "Packages/Billing/MLM Packages" collapsed to single "Package Master" entry.
- Old admin routes redirect to the unified pages with a one-line deprecation banner for one release.

## Phase 3 — Shared registration component

- New `src/components/registration/PackagePicker.tsx` — two-step selector:
  1. PV level chips (auto-populated from `SELECT DISTINCT total_pv FROM packages WHERE active`).
  2. Package cards grid for the chosen PV, with image, category, MRP/DP, "Select" button.
- Wired into:
  - `AdminCreateUser.tsx`
  - `EpinCreateUserForm.tsx` (Service Center + User E-PIN flows both use this component)
- Removes the old hardcoded package dropdowns everywhere.

## Phase 4 — Unified registration RPC

`public.register_member_with_package(p_user_id, p_sponsor_id, p_position, p_package_id, p_epin_id)`  returns `jsonb`. Atomic transaction:

1. Verify E-PIN valid + PV matches `packages.total_pv`.
2. Insert into `mlm_members` (`join_package = packages.name`, `join_package_id = packages.id`).
3. Call `auto_place_member` (already exists) using the resolved position.
4. Generate invoice via new `generate_package_invoice(p_user_id, p_package_id)` — creates `invoices` + `invoice_items` snapshotting all `package_items`.
5. `credit_pv_to_tree` using `packages.total_pv`.
6. Fire pair matching / direct referral triggers (already wired).
7. Mark E-PIN used.

`get_package_pv` is rewritten to prefer `packages.total_pv` by id, then by name, then legacy fallback so existing rows keep resolving.

## Phase 5 — Invoice + PDF

- Update `src/lib/invoicePdf.ts` (or new `packageInvoicePdf.ts`) to render the GST invoice with the full product breakdown pulled from `invoice_items`, showing HSN, Qty, MRP, DP, GST %, GST amount, line total, and package footer totals.
- Downloadable from Admin → Member detail, User dashboard → Orders, and auto-attached to the welcome WhatsApp/email flow (already wired).

## Phase 6 — Cleanup

After 1 build cycle of the new UI working:

- Drop legacy admin routes.
- Drop `_legacy_*` tables (separate migration, user-approved).
- Remove hardcoded `9999 / 4999 / 2490` branches from `auto_place_member` and `get_package_pv`.

## Technical notes

- All new SQL runs through the migration tool with GRANTs + RLS per house rules.
- `packages.total_pv`, `packages.total_mrp`, `packages.total_dp`, `packages.gst_amount`, `packages.invoice_amount` are maintained by a trigger on `package_items` (INSERT/UPDATE/DELETE) so the UI never has to keep them in sync manually.
- `AdminIncomePlans.tsx` (recently added) gets a link to Package Master instead of the old MLM Packages page.
- Rank engine already uses matching pairs only — no change needed.
- No changes to auth, wallets, withdrawal or KYC modules in this redesign.

## Rollout order (each step = one migration or one PR)

1. Phase 1 migration (schema + backfill).
2. Phase 2 admin UI + `AdminPackageMaster` / `AdminProductMaster`.
3. Phase 3 shared `PackagePicker` + wire into all three registration entry points.
4. Phase 4 `register_member_with_package` RPC + swap call sites.
5. Phase 5 invoice PDF refresh.
6. Phase 6 legacy cleanup (only after you confirm live registrations are working on new flow).

Reply **"go phase 1"** to start with the schema + backfill migration, or tell me to reorder / skip a phase.
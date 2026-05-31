## Repurchase Shop + Separate Binary Plan

Distributor login பண்ணினப்புறம் repurchase products purchase பண்ணி, அதுக்கான PV separate-ஆ track ஆகி, அதுக்கான independent binary matching payout (admin slabs) கொடுக்கிற முழு system.

### 1. Database (single migration)

**Schema additions**
- `products` → `is_repurchase boolean default false`
- `orders` → `is_repurchase boolean default false`
- `mlm_members` → `repurchase_left_pv`, `repurchase_right_pv`, `cf_repurchase_left_pv`, `cf_repurchase_right_pv`, `repurchase_daily_income`, `repurchase_weekly_income`, `last_repurchase_income_date`, `last_repurchase_income_week`, `today_repurchase_pairs`, `total_repurchase_pairs`

**New tables** (admin-configurable, RLS + grants)
- `repurchase_matching_slabs` (matching_pv, pair_income, active, sort_order)
- `repurchase_commission_settings` (binary_capping_type, daily_cap, weekly_cap, monthly_cap, admin_charge_percent, tds_percent, enabled)
- `repurchase_matching_income_logs` (user_id, pairs, slab_id, gross, admin_charge, tds, net)

**New functions**
- `add_repurchase_pv_to_tree(member_id, pv)` — walks placement tree, adds to `repurchase_left_pv` / `repurchase_right_pv`
- `process_repurchase_matching(member_id)` — finds best slab, applies caps, deducts BV, credits wallet, logs income (`type='repurchase_matching'`)
- `credit_order_repurchase_pv(order_id)` — runs for `orders.is_repurchase=true`, sums PV, calls `add_repurchase_pv_to_tree`, then matches up the tree

**Seed**: 1 default slab `50 PV → ₹500`, default settings (₹5000/day, 10% admin, 5% TDS — admin can edit).

### 2. Edge function update
`verify-shop-payment` (and any order-paid path) — when `order.is_repurchase = true`, call `credit_order_repurchase_pv` instead of `credit_order_pv`.

### 3. User UI
- `UserRepurchaseShop.tsx` rewrite: list all `products.is_repurchase=true` (not gated by wallet balance). Show `+PV` badge. **Shop Now** (Buy Now → checkout) + **Add to Cart** buttons. Mark cart as repurchase mode (sessionStorage `cart_mode=repurchase`).
- `Checkout.tsx`: if repurchase mode, set `orders.is_repurchase=true`, auto-apply repurchase wallet balance toward total, remaining via Razorpay.
- User dashboard income page: show new "Repurchase Matching" income type + repurchase PV totals card.

### 4. Admin UI
- `AdminPackages.tsx` / `BillingProducts.tsx`: add **Repurchase eligible** toggle.
- New page `/admin/mlm/repurchase-matching` (`AdminRepurchaseMatching.tsx`): CRUD slabs + commission settings (caps, admin charge, TDS, enable/disable). Sidebar entry under MLM section.
- `AdminMlmReports.tsx`: add repurchase matching income summary.

### Technical notes
- Uses placement tree (same `placement_parent_id`), but a totally separate PV ledger so joining BV remains untouched.
- Wallet credits go to existing `wallets.balance`; income row tagged `type='repurchase_matching'`.
- All amounts/caps/slabs come from DB — zero hardcoding.
- No user IDs / genealogy / existing wallet balances modified.

### Out of scope
- Repurchase rank rewards (use existing rank system only).
- Repurchase-only direct referral commission (existing direct referral applies via `credit_direct_referral` if enabled).

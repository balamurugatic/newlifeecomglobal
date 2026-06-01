## Goal

1. **Public Shop** — any visitor (no login) can browse and buy all products at **Customer Price**.
2. **Distributor Shop** — logged-in distributor sees **Distributor Price** + earns **PV** on purchases (already working — verify only).
3. **Per-Product Affiliate Sharing** — any distributor can share an individual product link. When a customer/visitor buys via that link, an admin-defined **profit %** of that product is credited to the sharer's **Affiliate Wallet**.

---

## Current State (verified)

- `products` already has `price`, `discount_price` (customer price) and `distributor_price` + `pv`.
- `/shop` (`Shop.tsx`) already shows correct price by login state; PV credits work via `credit_order_pv`.
- "Affiliate Wallet" page today reads from `direct_wallets` (sponsor signup commission). This is misleading and will be **kept as is** (renamed in UI to "Sponsor Commission") — a new dedicated affiliate wallet will be built for per-product sharing.
- No per-product affiliate system exists.

---

## Changes

### 1. Database (single migration)

**`products` — add:**
- `customer_price numeric default 0` (explicit; if 0, fall back to `discount_price || price`)
- `affiliate_percent numeric default 0` (per-product commission %)
- `affiliate_enabled boolean default true`

**`orders` — add:**
- `affiliate_user_id uuid` (the sharer who earned the commission)
- `affiliate_member_code text` (snapshot)
- `affiliate_commission numeric default 0` (snapshot of credited amount)

**New tables:**
- `affiliate_wallets` (`user_id`, `balance`, `total_earned`, `total_withdrawn`)
- `affiliate_wallet_transactions` (`user_id`, `order_id`, `product_snapshot jsonb`, `amount`, `direction`, `description`, `created_at`)
- `affiliate_settings` (singleton: `enabled`, `default_percent`, `min_payout`, `cookie_days`)

**New functions:**
- `ensure_affiliate_wallet(uuid)`
- `credit_order_affiliate(p_order_id uuid)` — runs on paid order; if `affiliate_user_id` set and sharer ≠ buyer, computes `sum(line_total * product.affiliate_percent/100)` and credits.

All tables get GRANTs + RLS (users read own; service_role full).

### 2. Edge Functions

- `create-shop-order` — accept new field `affiliate_ref` (member_code). Resolve to `affiliate_user_id`; reject if it equals buyer; store on order.
- `verify-shop-payment` — after marking paid, call `credit_order_affiliate` in addition to existing PV credit.

### 3. Frontend

**Public-facing:**
- Homepage `Hero`/`Products` — add prominent **Shop Now** CTA to `/shop` (already partially present; ensure visible to guests).
- `Shop.tsx` — add product detail route `/shop/p/:id` (new `ProductDetail.tsx`) so affiliate links can deep-link. Show "Add to Cart" + "Buy Now". No login required.
- `Cart.tsx` / `Checkout.tsx` — read affiliate ref from `localStorage.affiliate_ref` (set on link visit) and pass to `create-shop-order`.

**Distributor:**
- On each product card (when logged-in active distributor), add **Share & Earn** button → opens dialog with:
  - Affiliate link: `${origin}/shop/p/<id>?aff=<member_code>`
  - WhatsApp / Copy / Native share buttons
  - Shows the product's `affiliate_percent` and indicative earning.
- New page `/dashboard/affiliate-wallet` — shows balance, transactions (from new `affiliate_wallet_transactions`), withdraw → transfer to main wallet.
- Sidebar: rename existing "Affiliate Wallet" entry to "Sponsor Commission"; add new "Product Affiliate Wallet" entry.

**Admin:**
- Product editor — add `customer_price`, `affiliate_percent`, `affiliate_enabled` inputs.
- New page `/admin/affiliate-settings` — edit defaults; view all affiliate transactions with filters and CSV export.

### 4. Affiliate ref capture

`App.tsx` (or new `useAffiliateRef` hook on `/shop/p/:id`): on mount, if `?aff=XXX` is in URL, store `{code, ts}` in `localStorage.affiliate_ref` with `cookie_days` TTL. Cleared after a successful purchase.

---

## Out of Scope

- Tiered/multi-level affiliate (only direct sharer earns).
- Affiliate self-purchase commission (blocked).
- Withdrawal directly to bank from affiliate wallet (use existing transfer-to-main flow).
- Anti-fraud (rate-limit / device fingerprint) — basic only.

---

## Rollout

1. Run migration (tables, columns, functions, GRANTs, RLS).
2. Update edge functions.
3. Build `ProductDetail` page + share dialog + affiliate capture.
4. Build user affiliate wallet page + admin settings.
5. Verify guest checkout → affiliate credit end-to-end.

Reply **"go"** to start implementation, or tell me what to adjust.

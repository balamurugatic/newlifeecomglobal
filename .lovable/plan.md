## Current state (already in the app)

- Public routes: `/shop`, `/cart`, `/checkout`, `/order-success/:orderNumber`
- `CartProvider` (add / update qty / remove / subtotal)
- `orders` table with guest fields, Razorpay fields, payment + order status
- Edge functions `create-shop-order` and `verify-shop-payment` (Razorpay online payment)
- Admin: `/admin/orders` (AdminOrders.tsx)
- Categories already drive Shop via `product_categories` + `products.category_id`

## Gaps to close (only these will be changed)

### 1. Database — small migration
Add to `public.orders`:
- `shipping_address_line2 text`
- `shipping_country text default 'India'`
- `payment_method text default 'online'` — `'online' | 'cod'`
- `courier_name text`
- `tracking_number text`
- `tracking_url text`
- `status_history jsonb default '[]'` — append on each status change

Add `'packed'` to allowed `order_status` values (no enum, just app-side; current column is `text`).

### 2. Checkout page (`src/pages/Checkout.tsx`)
- Add fields: Address Line 2, Country (default India)
- Add **Payment method** toggle: Online (Razorpay) / Cash on Delivery
- COD path: create order directly with `payment_status='pending'`, `payment_method='cod'`, `order_status='pending'` — no Razorpay call
- Stronger client-side validation (zod): name, mobile (10‑digit IN), pincode (6‑digit), required address fields
- Email stays optional

### 3. Edge function `create-shop-order`
- Accept `payment_method` + `address_line2` + `country`
- For `cod`: skip Razorpay; insert order, return `{ order_number, mode: 'cod' }`
- For `online`: unchanged

### 4. Admin Orders (`src/pages/AdminOrders.tsx`)
- Status dropdown: Pending → Confirmed → Packed → Shipped → Delivered, plus Cancelled
- Payment status: Pending / Paid / Failed (editable for COD orders only)
- Courier name + tracking number + tracking URL inputs on row drawer
- "Print invoice" button → opens existing invoice route in a new tab (reuses `InvoiceView`)
- "Export CSV" of filtered orders
- Each status change appends to `status_history` with admin id + timestamp

### 5. Customer tracking
- New public page `/track/:orderNumber` — shows order timeline from `status_history`, courier + tracking link, delivery address
- Link surfaced from OrderSuccess and order confirmation WhatsApp message

### 6. Notifications (free-only, per project rule)
- After order placed: open WhatsApp web link to admin (`wa.me/<admin>`) with order summary — already partly wired, will standardize
- Customer-facing confirmation: WhatsApp share link in OrderSuccess + tracking URL
- Email confirmation via existing `send-welcome-email` pattern (Resend connector already present), only when customer provides email

### 7. Untouched (explicitly)
- Distributor / MLM / Service Center / Member portals
- E-PIN, payouts, training, CRM
- Repurchase shop (`/dashboard/repurchase-shop`) — separate flow, keeps its own logic

## Out of scope (not requested or already done)
- New product CRUD UI (already exists in admin)
- Category management (already exists)
- PhonePe — keeping Razorpay as the online gateway (already integrated, supports UPI/cards/wallets natively)

## Files to add / edit

Add:
- `supabase/migrations/<ts>_shop_orders_ext.sql`
- `src/pages/TrackOrder.tsx`

Edit:
- `src/pages/Checkout.tsx`
- `src/pages/AdminOrders.tsx`
- `src/pages/OrderSuccess.tsx`
- `src/contexts/CartContext.tsx` (only if a missing helper surfaces)
- `supabase/functions/create-shop-order/index.ts`
- `src/App.tsx` (register `/track/:orderNumber`)

Approve and I'll build it in one pass.
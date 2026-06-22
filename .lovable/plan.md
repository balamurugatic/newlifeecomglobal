
# Binary Matching v2 — Member-Count Pair Engine

Switches the entire MLM pair-matching system from BV (purchase value) accumulation to **active-member counting** on each leg, with commission driven by the matched member's **package PV**.

## 1. Database migration

### Schema changes on `mlm_members`
Add (keep old columns for safety, mark as deprecated, don't read them):
- `left_active_count int default 0`
- `right_active_count int default 0`
- `cf_left_count int default 0`  — carry forward left members
- `cf_right_count int default 0` — carry forward right members
- `total_matched_pairs int default 0`
- `today_matched_pairs int default 0`
- `today_pair_commission numeric default 0`
- `total_pair_commission numeric default 0`
- `paid_commission numeric default 0`
- `pending_commission numeric default 0`
- `last_pair_date date`

### Slabs table reseed (`mlm_pair_matching_slabs`)
Wipe and insert: `(30,300), (50,500), (70,700), (100,1000)` — column `matching_pv` now means "package PV", `pair_income` is commission per matched pair at that PV.

### Packages reconfigured (`mlm_packages`)
Update existing packages so `pv` ∈ {30, 50, 70, 100}. Anything else is deactivated. New code uses `mlm_members.join_package` → look up package → `pv`.

### New RPC: `process_pair_matching_v2(p_member_id uuid)`
For each ancestor walking up from a newly activated member:
1. Count **active** descendants on left subtree and right subtree (recursive CTE).
2. `available_left = left_count + cf_left_count`, same for right.
3. `pairs = min(available_left, available_right)`.
4. If `pairs > 0`:
   - Look up matched member's package PV → slab → commission per pair.
   - Use the **new member's** package PV (the one triggering the match) to price each new pair, summed across pairs created since last run.
   - Apply daily/weekly/monthly cap from `mlm_commission_settings` (kept).
   - Update `cf_left_count`, `cf_right_count` to leftovers.
   - Increment `today_matched_pairs`, `total_matched_pairs`, `today_pair_commission`, `total_pair_commission`, `pending_commission`.
   - Insert into `mlm_matching_income_logs` (reuse table, `matching_pv` = package PV, `pairs_matched` = pairs this run).
   - Credit `wallets` and insert `mlm_income` row with `status='pending'`.

### New RPC: `rebuild_all_pair_matching()`
Admin-only. Wipes:
- `mlm_matching_income_logs`
- `mlm_income` where `type='binary_matching'`
- reverses wallet balances by reading those `mlm_income` rows first
Then resets counts on `mlm_members` and walks the tree bottom-up replaying matches with the new engine.

### New trigger on `mlm_members`
On INSERT or UPDATE-of-status to `active`: call `process_pair_matching_v2` for every ancestor up the tree.

## 2. Edge function updates
- `epin-create-user` and `admin-create-user`: replace the existing `process_binary_matching` call chain with `process_pair_matching_v2`.

## 3. Frontend

### `src/components/mlm/BinaryTreeView.tsx` (genealogy card)
Remove all BV display (`total_left_bv`, `total_right_bv`). Each card shows:
- User ID (member_code), Name, Package PV, Left Count, Right Count, Matched Pair, Carry Left, Carry Right, Today's Commission, Total Commission.

### `src/pages/AdminMlmCommission.tsx` → new "Binary Commission Dashboard"
Columns: User ID, Name, Left Members, Right Members, Matched Pairs, Carry Left, Carry Right, Today's Pair, Today's Commission, Total Pair, Total Commission, Paid Commission, Pending Commission.
Filters: date range, search by member_code/name. Export Excel/PDF (reuse `exportUtils`).

### New page `src/pages/AdminPairReports.tsx`
Daily / Weekly / Monthly tabs aggregating `mlm_matching_income_logs`. PDF + Excel export.

### `src/pages/AdminMlmSlabs.tsx`
Update label: "Package PV" instead of "Matching PV". Hint text revised.

### User wallet (`src/pages/UserWallet.tsx`)
Show transaction status badges: Pending / Approved / Paid. No code path change needed beyond label.

## 4. Admin tools
Add "Rebuild Pair History" button in `AdminMlmCommission.tsx` that calls `rebuild_all_pair_matching()` after confirmation.

## 5. Files touched
**New**
- `supabase/migrations/<ts>_binary_matching_v2.sql`
- `src/pages/AdminPairReports.tsx`

**Edited**
- `src/components/mlm/BinaryTreeView.tsx`
- `src/pages/AdminMlmCommission.tsx`
- `src/pages/AdminMlmSlabs.tsx`
- `src/App.tsx` (route for AdminPairReports)
- `supabase/functions/epin-create-user/index.ts`
- `supabase/functions/admin-create-user/index.ts`

## 6. Verification
- Migration runs; slabs table has 4 rows; packages reseeded.
- Call `rebuild_all_pair_matching()` and confirm root admin shows correct pair count for existing L+R members.
- Create a new test member via E-PIN flow → check `mlm_matching_income_logs` row + wallet credit.
- Admin dashboard reflects counts and pending commission.

## Notes / trade-offs
- Old BV columns remain in DB unused (safer than dropping; can be removed later).
- "Pending → Approved → Paid" flow: new credits inserted as `pending`; existing payout/approval system marks them `paid` when withdrawn — no separate approval queue added unless you want one.
- Daily/weekly caps kept from existing `mlm_commission_settings`; tell me if you want them removed.

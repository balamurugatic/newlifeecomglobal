# Scalability and reliability work

- [x] Measure real visitor performance, database health, slow queries, and current capacity.
- [x] Audit Service Entry concurrency and frontend/database request paths.
- [x] Implement safe code-only optimizations without changing design or business rules.
- [x] Obtain approval before any database migration, paid upgrade, or ad-hoc rate limit.
- [x] Apply the approved read-performance indexes and verify their query plans.
- [x] Run initial controlled, non-destructive load tests and record the measured timeout region.
- [x] Apply the approved placement-slot unique index and concurrent-placement retry, then run regression checks.
- [ ] Run authenticated and 500–10,000 client stages in an isolated/distributed environment with test data; these levels are not verified.
- [x] Finish the final regression checks and issue the report of changes, evidence, and remaining recommendations.

# Email update

- [x] Survey and convert account, welcome and statement emails without changing their content or business rules.
- [x] Add delivery-event handling and remove only the retired email project files.
- [x] Finish regression, browser and deployment checks, then commit the reviewed update.

# Service Entry package assignment

- [x] Remove only the Service Entry package selector and resolve its active package directly from E-PIN PV.
- [x] Verify automatic submission, unchanged member-portal selection, and the existing registration validation.

# Temporary credential notifications

- [x] Add separate, duplicate-safe credential email and wa.me delivery after member activation.
- [x] Add audited admin temporary-password viewing and mandatory first-login password change.
- [x] Run notification, registration, security, build and browser regression checks without using live member credentials.

# Password-preserving activation

- [x] Preserve chosen passwords during activation and welcome retries, including legacy credential requests.
- [x] Keep requested temporary resets separate and protected; clarify the admin confirmation.
- [x] Verify 20 activation, reset and notification checks; deploy the welcome function and confirm unauthenticated requests are refused without changing live member accounts.

# Bulk member E-PIN transfers

- [x] Allow 1–100 E-PINs per member transfer while retaining available-stock checks and service-center behavior.
- [x] Verify 16 quantity/lookup tests and 10/20/100 confirmation screens with simulated stock; 101 rejected and no production E-PINs transferred.
- [x] Clarify sponsor selection applies only to new E-PIN registrations; keep existing members and transfer form unchanged.
- [x] Verify edited sponsor selection in both forms with 8 regression tests; member form browser checks resolved two valid IDs and rejected an invalid edit without registering or consuming E-PINs. Clarify that receiving an E-PIN does not lock the sponsor.

# Login and registration performance investigation

- [x] Audit sign-in, registration, database and page-load timings for admins and members without changing any settings, data or logic.
- [x] Deliver the findings report, including whether the Mini upgrade is actually necessary; make no change without approval.
- [ ] Awaiting approval: finish registration documents and emails in the background, and run registration and admin sign-in checks together.
- [ ] Awaiting approval: Mini database size (optional, for the Disk IO alert).

# Selected security issues (15 Dec 2026)

- [x] Code fixes: safe referral export, active-admin checks for user deletion and the network check, short-lived identity document links, payment check order, signed-in training video links.
- [x] Deploy the three changed backend functions.
- [x] Database rules: self-approval of identity and payout details, commission and wallet routines, trashed admins, inactive-member reads, lead rules, referral reward limits, duplicate check, business reset password check.
- [x] Make the training video storage private.
- [x] Mark each selected issue fixed or not applicable.

# Compensation plan correction (Dec 2026)

- [x] First pair at 200 + 100 PV, later pairs 100 + 100, ₹500 gross / ₹450 net, order PV once per order (live).
- [x] Cancel the old ₹250 referral balances with reversal entries (81 members, ₹25,000).
- [x] Restore the admin Re-credit PV button through an admin-only action; remove the blocked Rebuild Pair History button.
- [x] Remove the Affiliate menus, pages, shop "Share & Earn" labels and the checkout affiliate code; delete the affiliate wallet records (copy saved in Files) and the unused 200 PV slab.
- [x] Replace every "30 PV" pair-matching label with 100 PV Left + 100 PV Right = 1 pair = ₹500 (member wallet, admin PV page, slab defaults).
- [ ] Show first pair status, pending PV, gross, TDS and admin charges on the member and admin dashboards.
- [ ] Run the four test scenarios and update the pair-matching checks to the new first-pair rule.

# Permanent Delete

- [x] Add the admin Permanent Delete screen: Member ID search, related-record blocks, typed Member ID confirmation, activity log, sign-in account removal.
- [x] Route the Users and Trash "Delete Forever" buttons through it and remove the bulk permanent delete.
- [x] Verify with 6 mock tests and an admin browser check (not found, blocked, own ID, typed confirmation); no real member was deleted, so a real deletion is not yet exercised.

# Confirmed descendant-group deletion

- [x] Add complete affected-ID preview and repeat group/financial/access checks at deletion.
- [x] Update confirmation and remove sign-in accounts for the confirmed group.
- [x] Verify 8 handler tests and an admin browser preview of all 7 actual descendants, plus typed confirmation; no live member was deleted.

# Package management

- [x] Add admin-only atomic permanent package deletion, preserving E-PIN records and reporting replacement requirements.
- [x] Verify 7 regression tests, add-package access, live 111-E-PIN preview, exact-name confirmation and server rejection of wrong names/anonymous callers; no live package deleted.

# Commission History presentation

- [x] Simplify columns and reuse exact-member bank details with masked/reveal controls and horizontal scrolling.
- [x] Verify bank ownership, masking, unchanged commission values, build and running page without data writes; 12 regression tests passed and admin desktop/mobile checks passed.

# Weekly Income Voucher

- [x] Add member/admin vouchers with separate Placement/Repurchase PV, posted deductions, green/blue branding, print and PDF.
- [x] Apply the owner's choice: income Brought Forward always zero; weekly income only.
- [ ] Verify read-only access, real income/PV totals, PDF download, print and mobile presentation.

# Weekly PV credit process review

- [x] Inspect the existing tree-credit call chain, current matching routine, settings, audit history and indexes without writing production data.
- [x] Prepare the exact additive migration and mirrored tests for the 10,000 PV weekly ceiling, stronger-side carry-forward, weaker-side Plus Out and equal-side LEFT carry.
- [x] Weekly rollover: preserve carry-forward into the new India week; reset only the weekly matching allowance.
- [x] Run 22 TypeScript tests and 9 isolated SQL scenarios; save the exact SQL and test cases in the review document.
- [x] Income cap: match PV up to the weekly ceiling and cap payment only; income-capped pairs have zero commission.
- [ ] Held: see the Plus Out decision under Sunday–Saturday Weekly Income Voucher.

# Sunday–Saturday Weekly Income Voucher

- [x] Voucher screen, PDF and print: new header, member address, Actual / Matched / Carry Forward PV table, one A4 page, mobile layout, Sunday–Saturday weeks from 3 Jan 2027 with the 28 Dec – 2 Jan closing week.
- [x] Review-only database files and isolated rehearsal with made-up data (5 scenarios passed); 9 voucher tests passed.
- [x] Applied the Sunday–Saturday week to vouchers, PV credit, pair matching, the weekly cap, weekly positions, dashboards, weekly report filters and the statement email (migration 0033; only the week line of each routine changed).
- [x] Rehearsed with the installed routines and a simulated calendar: identical to the old behaviour up to Sat 2 Jan 2027 23:59, new week opens Sun 3 Jan 00:00 IST, no second allowance on Monday; live records unchanged after applying.
- [ ] Owner's decision: Plus Out rule and explicit 10,000 PV ceiling draft (scripts/sql/weekly_pv_credit_review.sql) — not applied; it permanently removes weaker-side PV.

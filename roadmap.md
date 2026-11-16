# Roadmap

## Equal-PV pair matching with carry-forward
- [x] Replace unequal first-pair consumption with equal-PV matching for every pair
- [x] Keep unmatched left/right PV in carry-forward and preserve commissions/caps
- [x] Update the mirrored TypeScript planner and dashboard wording
- [x] Test 100/50, 200/100 and 150/100, plus repeat-run duplicate prevention
- [x] Apply the database change and verify with rollback-only database tests

Note: 200/100 at 50 PV per leg necessarily leaves 100 left PV. It is carried forward under the explicit no-flush rule rather than incorrectly reset to zero.

## Simple Package Management & Auto Billing

- [x] Backup packages + package_items to backup tables
- [x] Switch package pricing to MRP-only (GST-inclusive); deprecate DP columns
- [x] Delete unreferenced package; deactivate fully-consumed ones (PIN-linked ones kept)
- [x] Rewrite Admin Package Master UI: MRP-only, simple, auto MRP/GST/PV totals
- [x] Shared pricing helper + test (GST-inclusive math) — 5 tests pass
- [x] Invoice PDF: DP "Rate" column replaced with taxable rate; function redeployed
- [x] Verify build + DB math (2×₹1180@18% → ₹2360, GST ₹360, PV 60; rolled back)

## Open / blocked
- Live browser check of Package Master page — blocked: admin sign-in not available in preview session
- BASIC, "power package" (PV 1,000,000 — looks like a test entry) and 150 PV Package left ACTIVE because 23 unused E-PINs still depend on them — awaiting user decision

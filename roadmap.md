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

# Login and registration performance investigation

- [x] Audit sign-in, registration, database and page-load timings for admins and members without changing any settings, data or logic.
- [x] Deliver the findings report, including whether the Mini upgrade is actually necessary; make no change without approval.
- [ ] Awaiting approval: finish registration documents and emails in the background, and run registration and admin sign-in checks together.
- [ ] Awaiting approval: Mini database size (optional, for the Disk IO alert).

# Selected security issues (15 Dec 2026)

- [x] Code fixes: safe referral export, active-admin checks for user deletion and the network check, short-lived identity document links, payment check order, signed-in training video links.
- [ ] Deploy the three changed backend functions (blocked by backend maintenance until about 15:00 UTC).
- [ ] Database rules: self-approval of identity and payout details, commission and wallet routines, trashed admins, inactive-member reads, lead rules, referral reward limits, duplicate check, business reset password check (blocked by the same maintenance; read live rules first).
- [ ] Make the training video storage private only after the new video links are published.
- [ ] Mark each selected issue fixed or not applicable once its fix is live.

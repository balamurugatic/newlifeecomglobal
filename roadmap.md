# Scalability and reliability work

- [x] Measure real visitor performance, database health, slow queries, and current capacity.
- [x] Audit Service Entry concurrency and frontend/database request paths.
- [x] Implement safe code-only optimizations without changing design or business rules.
- [x] Obtain approval before any database migration, paid upgrade, or ad-hoc rate limit.
- [x] Apply the approved read-performance indexes and verify their query plans.
- [x] Run initial controlled, non-destructive load tests and record the measured timeout region.
- [ ] Resolve the placement-slot concurrency safeguard after separate user approval.
- [ ] Run authenticated and 500–10,000 client stages in an isolated/distributed environment with test data; these levels are not verified.
- [x] Finish the final regression checks and issue the report of changes, evidence, and remaining recommendations.

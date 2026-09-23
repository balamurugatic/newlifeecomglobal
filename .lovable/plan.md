# Fix Create Member package ID validation

## Scope
- Keep one canonical selected package ID in the member form.
- Derive validation and the submit payload from the active package loaded by that exact ID.
- Preserve automatic selection for the matching 60 PV package; never validate by package name or displayed text.
- Add temporary server logging for the submitted package ID, selected package PV, and E-PIN PV immediately before backend validation.
- Deploy the registration function and test the complete Create Member flow with a Silver 60 PV package, including member placement and E-PIN consumption.

## Technical details
- Replace package-object state as the source of truth with package-ID state.
- Resolve the selected package from the active package list by ID for both checklist validation and submission.
- Reject submission locally only when that resolved ID is absent or its numeric PV differs from the E-PIN PV.
- Confirm the edge function queries `packages.id` from the payload and passes the same ID to `complete_epin_member_registration`.
- Use a rollback-safe end-to-end test so no test member or E-PIN remains.

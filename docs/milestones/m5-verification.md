# Milestone 5 — web movement verification

The original repository assessment is historical; movement writes and vehicle-profile controls are now implemented.

## Delivered

- Six distinct actions: check-in, temporary handover, return, permanent legal ownership transfer, facility transfer and linked reversal.
- Database-enforced authority/state/version checks, immutable movement history, atomic audit entries, serialized actor-scoped retries and reversal snapshots.
- Live profile buttons with permission/state gating; maintenance-blocked handover feedback; mandatory ownership confirmation; movement-register links.
- Sending-facility Manager/System Admin transfer authority matches the confirmed rules; destination approval is not required.

## Verification

- 55 tests passed across six files, including 19 focused movement tests.
- Latest available build entry: build OK.
- Signed-in browser used a temporary test account and a newly registered QA vehicle, never an existing operational vehicle.
- Check-in → handover → return → reversal → return, facility transfer/reversal and ownership transfer/reversal all saved successfully and read back through the profile.
- Reload confirmed restored legal ownership. Activity showed linked reversal audit entries; the live register search returned the test vehicle's events.
- No browser page errors in the end-to-end run. Desktop profile inspected; mobile dialog opened, though the captured mobile image caught its entrance transition.
- The QA vehicle and its immutable movement history remain clearly labelled as test records; they were not removed by bypassing append-only protections.

## Review boundary

Pause here before M6. P-03, P-05, P-09/P-10 and the new P-22/P-23 remain provisional. Field live workflows/offline drafts are reserved for M9; evidence attachments and full role-matrix database hardening remain later work. M4 add was exercised in this run; its separate edit/duplicate browser acceptance was not completed here.
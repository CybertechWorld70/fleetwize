# Milestone 5 repository assessment (2026-11-27)

## Executive result

Milestones 1–4 are marked complete in `roadmap.md`. The repository does contain a substantial Lovable Cloud-backed web application and a working vehicle register implementation. Milestone 5 is **not complete**: the database has a movement table and event types, but no movement transaction functions are present in the checked-in database API/types; the movements page was still reading illustrative sample data and vehicle-profile movement actions were intentionally disabled. This change delivers the first M5 slice: the movements register now reads persisted events through the existing Supabase client, applies facility scope in the interface in addition to database RLS, and supports search and event-type filters.

This is not a claim that movement writes or the full M5 have been implemented. Those require Lovable-managed database functions and migrations, which repository instructions explicitly reserve for Lovable.

## What the repository currently contains

| Area | Evidence found | Assessment |
|---|---|---|
| Foundation / design (M1) | Responsive authenticated shell, phone-first `/field` screens, design-system route, sample-data notice and canonical design/domain modules | Implemented in the web repository; no separate native mobile application. |
| Database / access (M2) | Four SQL migrations, facility/user/vehicle/movement/maintenance/audit tables and RLS-oriented security functions | Schema and access foundations are checked in. A deployment or live database migration state was not independently verified. |
| Sign-in and administration (M3) | Auth/reset/setup routes, session/profile queries, facility scope, role-aware navigation and user administration code | Implemented in the current Lovable Cloud architecture. |
| Vehicle register (M4) | Duplicate checking, registration and audited optimistic-concurrency edit RPC calls, live queries, search/filter, vehicle profile and tests | Implemented in the current code. Runtime acceptance still requires the configured Cloud environment. |
| Movement register (M5) | Movement table/schema and seeded sample events existed; page used `SAMPLE_MOVEMENTS` | This update replaces the sample-backed register with live, RLS-protected reads, scope filtering, search, and category tabs. |
| Movement writes (M5) | No movement write functions appear in checked-in generated database function types; vehicle profile actions were disabled | Not implemented. No direct client table writes have been added. |
| Maintenance (M6) | Tables, event history and lifecycle rules exist; UI workboard uses `SAMPLE_MAINTENANCE`, create action disabled | UI and live write workflows remain. |
| Facilities (M7) | Facility selection/read access exists; full admin directory/detail/assignment workflows remain to be verified and implemented | Not complete based on roadmap and available screen evidence. |
| Overview/reports/audit (M8) | Routes and layouts exist, but overview and movement screens visibly use sample data; full live reporting/export is not complete | Not complete. |
| Field app/offline (M9) | Phone-first routes and sync-state domain vocabulary exist; sample drafts are illustrative | Live movement flows, durable drafts, sync and conflict resolution are not complete. |
| Hardening (M10) | Unit tests exist for domain/access/vehicles and routing | Automated and manual release hardening remains. |

## Important architecture / documentation gaps

- The checked-in `AGENTS.md` and decision D-001 establish Lovable Cloud + database functions as the current approved backend, superseding the earlier NestJS/Prisma handoff. D-002 establishes `/field` as a phone-first web experience rather than an Expo project. Continue this architecture unless the product owner changes those decisions.
- The user-provided PRD and design documents were not present in the repository tree inspected for this assessment. The repository has a docs README/decision log/database README, but the handoff and design source documents need to be committed if they are intended to remain repository source of truth.
- `.env` is tracked in the repository tree. Review it privately; if it contains credentials, remove them from version control and rotate them. Do not copy secret values into issues, documentation or chat.
- `roadmap.md` listed M5 as not started even though the user said M1–M4 are complete. This update records M5 as in progress and makes the incomplete backend-dependent work explicit.

## M5 boundary and next implementation steps

1. In Lovable, create transactional `SECURITY DEFINER` functions for check-in, temporary handover, return, permanent ownership transfer, facility transfer and reversal. Each must re-check active user, facility assignment/role, vehicle state, blocking maintenance, idempotency key and optimistic/current state; append movement and audit event and update the vehicle atomically.
2. Add and apply the Lovable-managed migration, update generated database types, and add database-level tests for denied access, stale state, duplicate/idempotent submissions, transfer authority and reversal constraints.
3. Wire web/field forms to those RPCs only after the actual function signatures are available. Keep direct client movement-table writes prohibited.
4. Add movement detail links and pagination/date/facility filters after the secured mutation contract is stable.
5. Then continue M6 (maintenance workboard and lifecycle), keeping its writes behind database functions as well.

## Verification status

The change adds unit tests for movement category filtering, destination-facility visibility, and search staying within the caller-provided facility scope. This API session has GitHub file-write tools but no local runtime, database credentials, or Lovable migration tool; therefore it cannot execute the project test/build commands, verify a live database, or apply a schema migration. Run `bun test` and `bun run build` in the project environment after Lovable sync, and verify the movement read query against the configured Cloud database.

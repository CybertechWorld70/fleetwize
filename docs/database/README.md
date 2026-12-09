# Fleetwize database (Milestones 2–5)

Managed PostgreSQL on Lovable Cloud. Migrations live in `drizzle/migrations/` and are applied by Lovable.

## Access model

| Concept | Where | Notes |
|---|---|---|
| System Admin (global) | `user_roles` (`app_role = system_admin`) | Override across all facilities. First account created is bootstrapped as System Admin (provisional P-11). |
| Facility role | `user_facilities` (`user_id`, `facility_id`, `role`) | One row per user per facility; a user may hold a different role at each facility. Roles: Vehicle Analyst, Vehicle Admin, Vehicle Manager. |
| Account status | `profiles.status` | Deactivated users lose all access immediately (every check calls `is_active_user`). |

Access-check functions (used by every policy): `is_active_user`, `is_system_admin`, `facility_role_of`, `has_facility_access`, `has_facility_role`, `can_view_user`.

**Clients can only read.** Every table grants signed-in users `SELECT` filtered by facility scope. All writes (check-in, handover, return, ownership/facility transfer, reversal, maintenance actions, user admin) go through server-side database functions added in Milestones 3–7, which re-check permission and current state and write the audit event in the same transaction.

## User & role administration (Milestone 3)

| Function (callable by signed-in users) | What it does |
|---|---|
| `admin_assign_facility_role(user, facility, role)` | Add or change a facility role; audited ("Facility role assigned/changed") |
| `admin_remove_facility_role(user, facility)` | Deactivate an assignment; audited |
| `admin_set_account_status(user, active, reason)` | Deactivate (reason required) / reactivate; audited |
| `admin_set_system_admin(user, grant)` | System Admin only; audited |
| `admin_check_invite(assignments, make_admin)` / `admin_assert_can_manage_user(user)` | Permission pre-checks before an invitation email is sent |

Rules live in `can_assign_facility_role` and `can_manage_user` (provisional P-15). Nobody can change their own access. Profile status and email can't be changed by direct client updates.

Triggers on sign-in accounts: new accounts get a profile with status `invited` (or `active` if already confirmed); confirming the invitation sets `active` and records "Invitation accepted"; each sign-in updates `last_seen_at`. Public sign-up is disabled (D-005); invitations, resends and sign-in blocking on deactivation run in server functions (`src/lib/users.functions.ts`).

## Vehicle register (Milestone 4)

| Function (callable by signed-in users) | What it does |
|---|---|
| `vehicle_check_duplicates(registration, vin, exclude)` | Finds existing vehicles with the same registration (ignoring case, spaces, punctuation) or VIN anywhere. Matches outside the caller's facilities are reported without details. |
| `vehicle_register(data)` | Adds a vehicle as `registered` (P-20) after permission (P-18), field (P-19) and duplicate checks; audited "Vehicle registered". Refused attempts are audited as denied. |
| `vehicle_update(vehicle, expected_version, changes, reason)` | Edits descriptive fields only (P-21) with optimistic concurrency on `version`; reason required for registration/VIN changes or a lower odometer; audited "Vehicle details edited" with before/after values. |

Permission helper: `can_edit_vehicles(user, facility)`. Validation helpers `vehicle_validate_fields` / `vehicle_assert_unique` are internal (not callable by clients).

## Movements (Milestone 5)

- `movement_check_in`, `movement_temporary_handover`, `movement_return`: active facility members or System Admin; vehicle-state and version checks. Temporary handover never changes legal ownership and is blocked by open blocking maintenance.
- `movement_ownership_transfer`: source Vehicle Manager or System Admin; explicit new owner, effective date and reason.
- `movement_facility_transfer`: sending-facility Vehicle Manager or System Admin; destination approval is not required. `movement_destinations` supplies only active destination names/codes without widening vehicle visibility.
- `movement_reverse`: latest event only, Manager or System Admin, reason required. Exact pre-movement snapshots restore status/owner/facility/custodian; historical events without snapshots cannot safely be reversed. Odometer readings are retained rather than rolled backwards.
- All six functions lock the vehicle, reject missing/stale versions, append movement and audit atomically, and serialize actor-scoped idempotent retries. Original events stay immutable.

## Tables

| Table | Purpose | Visibility |
|---|---|---|
| `profiles` | Name, email, phone, account status | Self, System Admins, managers/admins at a shared facility |
| `user_roles` | Global System Admin role | Self, System Admins |
| `facilities` | Code, name, address, time zone, capacity, active/archived | Assigned users, System Admins |
| `user_facilities` | Per-facility role assignment | Self, that facility's managers/admins, System Admins |
| `vehicles` | Identity (registration, VIN), facility, operational status, **legal owner** and **current custodian** (separate), optimistic `version` | Facility scope |
| `movements` | Check-in, temporary handover, return, permanent ownership transfer, facility transfer, reversal. `related_movement_id` links returns→handovers and reversals→originals. `client_txn_id` is the offline idempotency key. **Append-only.** | Source or destination facility scope |
| `maintenance_work_orders` | Issue, category, priority, status, assignee/vendor, costs (NGN, numeric), dates, completion | Facility scope |
| `maintenance_events` | Status-change and note history. **Append-only.** | Facility scope |
| `attachments` | File metadata (files go to private storage, ≤25 MB) | Facility scope |
| `audit_events` | Actor, action, record, facility, outcome, reason, before/after. **Append-only.** | Facility managers/admins, System Admins |

## Rules enforced in the database

- Registration numbers are unique ignoring case and punctuation; VINs unique ignoring case.
- Movements, maintenance events and audit events reject UPDATE and DELETE for everyone (verified).
- Maintenance lifecycle (D-004): Reported → Scheduled → In progress → Completed → Closed; Cancelled only before completion. Skipping steps is rejected (verified).
- Open High/Critical work orders default to `blocks_availability = true` (provisional P-03).
- Users cannot change their own account status or email.

## Health

`GET /api/public/health` → `{ status, database, latency_ms, checked_at }`. Returns 503 when the database is unreachable.

## Seed data

3 facilities, 8 vehicles, 13 movements, 5 work orders with history, 7 audit events (`source = 'seed'`). Illustrative only.

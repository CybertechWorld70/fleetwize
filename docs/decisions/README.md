# Fleetwize decision log

Each approved or provisional decision: owner, date, rationale, implementation impact.
Provisional = adopted from the documented proposals; the product owner may change it.

| ID | Decision | Status | Owner | Date | Impact |
|----|----------|--------|-------|------|--------|
| D-001 | Backend is Lovable Cloud (managed PostgreSQL, auth, server functions, file storage) instead of a separate NestJS + Prisma API. Business rules are enforced server-side through database policies and server functions. | Approved | Product owner | 2026-11-07 | Replaces handoff §3/§8 architecture. Same entities, rules and endpoints map to server functions. |
| D-002 | Vehicle Analyst mobile experience is a phone-friendly web app inside this project (`/field`), not React Native/Expo. | Approved | Product owner | 2026-11-07 | Offline drafts use durable browser storage (IndexedDB) with idempotency keys. |
| D-003 | Open rules use the documented proposals, marked provisional and reviewed each milestone. | Approved | Product owner | 2026-11-07 | See provisional rules below. |
| D-005 | Sign-in with email + password and Google. Registration is invite-only: public sign-up is switched off; accounts come only from invitations (or the one-time first-admin setup). Uninvited Google accounts are refused. | Approved | Product owner | 2026-11-09 | `/auth` has no sign-up; invitations from Users & roles; `/setup` closes once a System Admin exists. |
| D-004 | Maintenance lifecycle: Reported → Scheduled → In progress → Completed → Closed; Cancelled allowed from any open state. | Approved | Product owner | 2026-11-07 | Overrides handoff §7.6 status list. |

## Provisional rules (from documented proposals)

| ID | Rule | Source |
|----|------|--------|
| P-01 | Operational status: Registered, In facility, In temporary custody, Ownership transferred, Inactive. Maintenance is a separate dimension. | PRD §5.1, Design spec §6 |
| P-02 | Maintenance priority levels: Low, Medium, High, Critical. | Handoff §7.6 (levels not specified) |
| P-03 | A vehicle with an open High/Critical maintenance record is blocked from temporary handover. | Handoff §7.6 (rule to confirm) |
| P-04 | Vehicle identifiers: registration number (unique) and VIN/chassis (unique); internal ID is stable. | PRD BL-01, Handoff §6.2 |
| P-05 | Handover fields: receiving custodian name, phone, reason, odometer, condition note; expected return optional. | Handoff §7.2 |
| P-06 | Facilities are created/edited/archived by System Admin only. | PRD §3 |
| P-07 | Offline conflict options: review server state, then discard or edit-and-resubmit. Failed drafts can be retried. | Handoff §11 |
| P-08 | Overview KPIs: Total vehicles, In facility, In temporary custody, Maintenance attention (open records). Scoped to selected facilities. | Design spec §5, PRD §11 |
| P-09 | Permanent ownership transfer requires Vehicle Manager (at the vehicle's facility) or System Admin. | PRD §3, Design spec M07 |
| P-10 | Reversal requires Vehicle Manager or System Admin, a reason, and must not conflict with later movements. | PRD BL-07/08 |
| P-11 | The first account ever created becomes System Admin (bootstrap). Everyone after that has no access until assigned to a facility. | PRD §2.3 "bootstrap access" |
| P-12 | Audit log is visible to Vehicle Managers and Vehicle Admins at the facility, and to System Admins. Analysts do not see it. | Handoff §10 "permission-controlled" |
| P-13 | System Admin is a global role; Analyst/Admin/Manager are per-facility roles. | Handoff §2, §6.2 |
| P-15 | User administration: System Admin assigns any facility role and grants/revokes System Admin. A Vehicle Manager invites people and assigns Vehicle Analyst or Vehicle Admin only at facilities they manage, and can deactivate/reactivate only users whose every facility is one they manage (and who are not Managers or System Admins). Vehicle Admins cannot manage users. Nobody changes their own access. Deactivation needs a reason. | PRD §3 RBAC table ("Yes, proposed"/"within allowed roles") |
| P-16 | Navigation: everyone sees Overview, Vehicles, Movements, Maintenance, Facilities, Settings. Users & roles: Vehicle Managers and System Admins. Reports and Audit log: Vehicle Admins, Vehicle Managers, System Admins. | PRD §3, P-12 |
| P-17 | Deactivating an account also blocks sign-in (email and Google) and ends active sessions; data access stops immediately. New accounts show as "Invited" until the invitation is accepted. | Handoff §8 "session invalidation on deactivation" |
| P-14 | Money is stored in Naira (NGN) with two decimals. | Handoff §6.2 "Decimal for money" |
| P-18 | Adding and editing vehicles: Vehicle Admin or Vehicle Manager at the vehicle's facility, or System Admin. Vehicle Analysts view only. | PRD §3 RBAC table |
| P-19 | Required to add a vehicle: registration number, make, model, facility, legal owner. VIN/chassis is optional but must be unique. Model year 1950 to next year; odometer in whole km. Category and fuel type are suggestions stored as free text. | PRD §5.1, Handoff §6.2 |
| P-20 | A new vehicle starts as "Registered" with no custodian and moves to "In facility" only through a check-in (Milestone 5). | PRD §5.1, P-01 |
| P-21 | Editing changes descriptive details only. Facility, operational status, legal owner and custodian change only through movements. Changing the registration number or VIN, or lowering/clearing the odometer, needs a reason. A save is refused if someone else changed the vehicle since it was opened. Every add, edit and refused attempt is audited. | PRD BL-06/BL-09/BL-10 |
| D-006 | Cross-facility transfers are authorised by the sending facility's Vehicle Manager or System Admin; unrelated managers and Analysts cannot authorise them. Destination approval is not required. | Confirmed business rules |
| P-22 | Check-in is available for Registered/Inactive vehicles; return is required for temporary custody. Ownership/facility transfer is available for Registered/In facility vehicles only. | M5 state proposal; provisional |
| P-23 | Reversal is limited to the latest non-reversal event with a reliable snapshot. It restores operational status, owner, facility and custody but retains odometer readings. Older events without snapshots are refused rather than guessed. | M5 safety proposal; provisional |

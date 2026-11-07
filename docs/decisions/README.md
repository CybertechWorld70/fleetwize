# Fleetwize decision log

Each approved or provisional decision: owner, date, rationale, implementation impact.
Provisional = adopted from the documented proposals; the product owner may change it.

| ID | Decision | Status | Owner | Date | Impact |
|----|----------|--------|-------|------|--------|
| D-001 | Backend is Lovable Cloud (managed PostgreSQL, auth, server functions, file storage) instead of a separate NestJS + Prisma API. Business rules are enforced server-side through database policies and server functions. | Approved | Product owner | 2026-11-07 | Replaces handoff §3/§8 architecture. Same entities, rules and endpoints map to server functions. |
| D-002 | Vehicle Analyst mobile experience is a phone-friendly web app inside this project (`/field`), not React Native/Expo. | Approved | Product owner | 2026-11-07 | Offline drafts use durable browser storage (IndexedDB) with idempotency keys. |
| D-003 | Open rules use the documented proposals, marked provisional and reviewed each milestone. | Approved | Product owner | 2026-11-07 | See provisional rules below. |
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
| P-14 | Money is stored in Naira (NGN) with two decimals. | Handoff §6.2 "Decimal for money" |

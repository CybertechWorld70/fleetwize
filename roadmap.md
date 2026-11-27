# Fleetwize roadmap

Built in milestones. Each milestone ends with a review pause for questions and fixes.

- [x] M1 — Foundation & design system: tokens, web shell, phone shell, all screen layouts with labelled sample data, decision log
- [x] Apply final logo + app icon (sidebar, phone header, favicon)
- [x] M2 — Database: enable Lovable Cloud; facilities, users, per-facility roles, vehicles, movements, maintenance, attachments, audit; access policies; seed data
- [x] M3 — Sign-in & access: login, password reset, profile, facility context, role-aware navigation, Users & Roles admin
- [x] Public homepage / landing page at "/" inspired by fleetos.dev and fleetos.net (workspace overview moves to /overview)
- [x] M4 — Vehicles: register, search/filters, add with duplicate check, vehicle profile tabs, edit with audit
- [-] M5 — Movements: **in progress**. Live movement register, facility-aware filtering, search and event categories implemented. Secure movement write functions, workflows, reversal and action wiring remain pending Lovable-managed database migrations.
- [ ] M6 — Maintenance: workboard, record detail, lifecycle actions, availability blocking, evidence
- [ ] M7 — Facilities admin: directory, detail, user/vehicle assignments
- [ ] M8 — Overview, reports (CSV), audit log on live data
- [ ] M9 — Field app on live data + offline drafts, sync queue, conflict handling
- [ ] M10 — Hardening: access tests, error states, accessibility, release checklist

See [the M5 repository assessment](docs/milestones/m5-repository-assessment.md) for what was verified, remaining backend work and test limitations.

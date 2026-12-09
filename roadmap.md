# Fleetwize roadmap

Built in milestones. Each milestone ends with a review pause for questions and fixes.

- [x] M1 — Foundation & design system: tokens, web shell, phone shell, all screen layouts with labelled sample data, decision log
- [x] Apply final logo + app icon (sidebar, phone header, favicon)
- [x] M2 — Database: enable Lovable Cloud; facilities, users, per-facility roles, vehicles, movements, maintenance, attachments, audit; access policies; seed data
- [x] M3 — Sign-in & access: login, password reset, profile, facility context, role-aware navigation, Users & Roles admin
- [x] Public homepage / landing page at "/" inspired by fleetos.dev and fleetos.net (workspace overview moves to /overview)
- [x] M4 — Vehicles: register, search/filters, add with duplicate check, vehicle profile tabs, edit with audit
- [x] M5 — Web movements: live register, facility-aware filtering, vehicle links, check-in, temporary handover, return, permanent ownership transfer, facility transfer and linked reversal; transactional writes and signed-in roundtrip verified on an isolated test vehicle. Field/offline wiring remains in M9.
- [ ] M6 — Maintenance: workboard, record detail, lifecycle actions, availability blocking, evidence
- [ ] M7 — Facilities admin: directory, detail, user/vehicle assignments
- [ ] M8 — Overview, reports (CSV), audit log on live data
- [ ] M9 — Field app on live data + offline drafts, sync queue, conflict handling
- [ ] M10 — Hardening: access tests, error states, accessibility, release checklist

See [the original M5 repository assessment](docs/milestones/m5-repository-assessment.md) for the earlier baseline and [M5 verification](docs/milestones/m5-verification.md) for the completed web slice.

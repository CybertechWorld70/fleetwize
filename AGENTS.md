<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Fleetwize project rules

- Backend is Lovable Cloud (DB policies + TanStack server functions), not NestJS/Prisma — product owner approved the change (docs/decisions D-001) so the preview runs on live data.
- The analyst mobile app lives in this project under `/field` as phone-first web screens — Expo cannot be built here (D-002).
- Canonical status vocabularies, labels and transition rules live only in `src/lib/domain.ts` — one source keeps web, field app and server consistent.
- Every approved or provisional business decision is recorded in `docs/decisions/README.md` — the docs require decisions never be silently assumed.
- Clients only SELECT (facility-scoped policies); every business write is a SECURITY DEFINER database function that re-checks permission/state and writes its audit event in one transaction — keeps movements atomic and the server the only authority. Schema reference: `docs/database/README.md`.
- System Admin is a global role in `user_roles`; facility roles live per assignment in `user_facilities` — users hold different roles at different facilities.
- Signed-in pages live under `src/routes/_authenticated/` (client-only session gate); the public homepage is `/`, the signed-in home is `/overview`, and `/auth`, `/reset-password`, `/setup` stay public — keeps marketing and app separate without duplicate `/` routes.
- Who-can-do-what UI rules live in `src/lib/access.ts` and must mirror the database permission functions, which stay the authority — screens only offer actions the server will accept.
- Web pages wrap themselves in `AppShell`; field pages wrap in `FieldShell` — keeps pages movable under an auth layout later without layout rewrites.
- Vehicle form validation and edit-diff rules live in `src/lib/vehicles.ts` and mirror `vehicle_validate_fields` / `vehicle_update`, which stay the authority — people see problems before saving without a second rulebook.
- Movement forms share `src/lib/movements.ts` validation and call audited database RPCs; snapshot-backed reversals and actor-scoped idempotency keep retries and corrections safe.

# Preview environment — LaudoRápido

## Purpose

The `design/integration-preview` branch has an isolated data area for design review. It must not read or write production rows.

## Isolation model

- Postgres schema: `preview` in the existing Supabase database.
- Dedicated login role: `laudo_preview_login`.
- Role default: `search_path = preview, public`.
- Grants: `USAGE` on `preview`; `SELECT`, `INSERT`, `UPDATE`, `DELETE` on its tables; sequence usage.
- The application reads `PREVIEW_DB_SCHEMA=preview` and also sets `search_path` on the connection. Production does not define `PREVIEW_DB_SCHEMA` and stays on `public`.

This is a logical preview database, not a second Postgres cluster. It is persistent and can be reused for later design reviews.

## Vercel environment

These variables are scoped to the **Preview** environment and the branch `design/integration-preview`:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Connection using `laudo_preview_login` and TLS. |
| `PREVIEW_DB_SCHEMA` | `preview`; keeps the app out of `public`. |
| `EMAIL_PERMITIDO` | Review account allowlist. |
| `SESSION_SECRET` | Preview-only session signing secret. |

The preview account is `preview@laudorapido.dev`. Its password is delivered separately and must not be committed.

## Applying migrations

The normal migration command uses the same `db` client:

```powershell
$env:DATABASE_URL = "<preview connection string>"
$env:PREVIEW_DB_SCHEMA = "preview"
corepack pnpm db:migrate
```

Do not use the production `DATABASE_URL` with `PREVIEW_DB_SCHEMA` unset.

## Reuse and cleanup

- Reuse the schema for later preview deployments by keeping the Vercel branch-scoped variables.
- To reset only preview data, truncate the `preview` tables or drop and recreate the `preview` schema; never truncate `public`.
- Removing the preview environment requires an explicit destructive-action approval before dropping the schema or role.

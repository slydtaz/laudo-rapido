# Security handoff: PostgreSQL, storage and secrets

## Status
Planning-only handoff for the OpenCode agent. No vulnerability is asserted by this document and no credentials are included.

## Repository facts already confirmed
- The application uses PostgreSQL through `postgres-js` and Drizzle ORM in `src/lib/db/client.ts`.
- The production connection is supplied through `DATABASE_URL`; the code currently sets `prepare: false` for pooler compatibility.
- Media storage uses the S3-compatible Cloudflare R2 client in `src/lib/storage/client.ts`.
- Relevant environment names are documented in `.env.example`: database, R2 credentials, optional endpoint/public base, session secret and Google OAuth credentials.
- `.gitignore` currently ignores `.env*`; CI is in `.github/workflows/ci.yml`.
- This repository is not using Supabase as its application database in the inspected main branch. Do not add Supabase-specific RLS policies or assume a Supabase `service_role`.

## OpenCode agent mission
Perform a repository-wide, evidence-based audit and implement only confirmed fixes on this branch. Preserve existing behavior and do not expose secret values in logs, comments, test output or the PR.

### 1. Database connection and privileges
- Trace every database connection path, environment variable, migration runner and production runtime entry point.
- Verify TLS/SSL behavior for the actual managed PostgreSQL provider and whether connection options can silently disable certificate validation.
- Determine whether runtime and migration credentials are separated. Recommend or implement least-privilege roles only when the provider and deployment workflow support them.
- Review pool sizing, connection lifetime and serverless reuse for security and availability implications without inventing provider-specific settings.
- Check whether application tables, migration metadata and helper functions have excessive grants.
- Verify tenant isolation and foreign-key constraints against the current schema. Coordinate with PR #17/#24 rather than duplicating their authorization work.

### 2. R2 and object storage
- Trace every read/write/delete path and confirm the bucket is private by configuration, not merely by comments.
- Verify credentials are server-only and never serialized into client bundles, API responses or logs.
- Review object-key ownership checks, URL generation, content type, cache headers, object size and access lifetime.
- Check whether legacy public URLs remain accepted and whether that migration path is constrained to the configured origin.
- Do not change bucket ACLs or delete objects in production. Document any required dashboard-side action.

### 3. Environment variables and secret exposure
- Inventory all `process.env` references and classify each as server-only, build-time, or intentionally public.
- Search tracked files and Git history for credential-shaped values. Report only file/path, commit and secret category; never print the value.
- Verify no private secret uses a `NEXT_PUBLIC_` prefix or reaches client components.
- Validate the example file contains names and safe placeholders only.
- If a real secret was exposed, document the exact credential category and recommend rotation. Do not rotate, revoke, rewrite Git history or change production configuration without explicit owner authorization.

### 4. CI and repository settings
- Check whether secret scanning and dependency alerts are enabled or available.
- Add safe automated checks only when supported by the repository and current GitHub permissions.
- Review whether the current CI can accidentally print environment values.
- Do not claim GitHub settings were changed unless the API confirms it.

## Required evidence and tests
- Produce an inventory of database, storage and secret entry points with file paths.
- Add regression tests for any code-level issue fixed.
- Add static checks for accidental client exposure where practical.
- Run the complete existing test suite and production build after code changes.
- Record commands, exit codes and relevant sanitized output. If execution is unavailable, mark checks as NOT RUN.
- Distinguish confirmed vulnerabilities, hardening opportunities and provider-dashboard tasks.

## Compliance gate (AGENTS.md)
Any change to personal data, retention, authentication, security, storage provider, transfer, incident handling or data flow must update the corresponding legal text and `docs/compliance/` in the same change, update `VIGENCIA` and its test, then run `pnpm test` and `pnpm build`. If the required legal/business decision is unclear, stop only that change and request the owner.

## Safety constraints
- Never work on `main`; do not merge.
- Never print, copy into issues, or commit secrets.
- No destructive production DB, R2, account or history operations.
- Do not infer Supabase from old documentation. Confirm the actual live provider before provider-specific changes.
- Keep this PR focused on database, storage and secret handling. Leave CI workflow expansion to the dedicated security automation PR.

# Server-authoritative security hardening

## Objective

Make the server, not the browser, the authority for identity, authorization, tenant boundaries, account state, prices/values, workflow status, and every security-sensitive decision. Audit SQL construction and all untrusted input paths, then add regression tests that demonstrate client-side tampering cannot bypass server controls.

This plan is a hardening scope, not a claim that every listed exploit currently exists. Findings must be reproduced against the current code before being described as vulnerabilities.

## Initial architecture observations

- The application uses PostgreSQL through Drizzle ORM and `postgres-js`, not Prisma. Normal Drizzle query-builder expressions and the parameterized `sql` template should remain the default.
- The reviewed login route already trims/lowercases email, validates the payload with Zod, rate-limits attempts and checks email verification before issuing a session.
- The reviewed session implementation stores a SHA-256 hash of a high-entropy opaque cookie token.
- The middleware only checks cookie presence. This is intentionally not an authorization boundary; the real session lookup and allowlist check must remain server-side on every protected route.
- A previously reviewed access helper loads the user email for allowlist verification but must also be checked for consistency between the session tenant and the user's current tenant.
- The project has an explicit policy in `AGENTS.md`: authentication/security changes require the relevant legal content and compliance dossier to be updated in the same change, or the owner must be notified when a new obligation does not fit existing documents.

## Threat areas and implementation requirements

### 1. SQL injection and database abuse

- Inventory every database access, including dynamic filters, sort fields, raw SQL, migrations and helper utilities.
- Keep user values in Drizzle's parameterized query builder or parameterized `sql` template interpolation. Never concatenate request data into SQL strings.
- Do not introduce `sql.raw` with user-controlled values, driver-level query strings assembled from request data, or unsafe raw-query equivalents.
- Dynamic identifiers (column names, sort direction, table names) must come from fixed server-side allowlists; SQL parameters cannot safely stand in for identifiers.
- Validate UUIDs, limits, offsets, enums and search inputs at the API boundary. Cap pagination and query complexity.
- Verify the DB role used by the application has only the privileges required at runtime; migrations should use a separate elevated credential when the deployment supports it.
- Add adversarial tests using quotes, comment markers, boolean tautologies, stacked-statement payloads and encoded variants. Assert they are treated as data, cannot cross tenant boundaries, and do not alter schema or records.

### 2. Browser tampering and server-authoritative state

- Treat every browser-provided value as untrusted, including hidden inputs, disabled controls, DOM attributes, React state, query parameters, localStorage, IndexedDB, cookies other than the opaque session credential, and client-side feature flags.
- Never accept client assertions such as `isAdmin`, `authorized`, `emailVerified`, `role`, `empresaId`, `ownerId`, `plano`, `paid`, `status`, `price`, `valor`, `approved` or `canAccess` as proof of permission or business state.
- Derive user and tenant identity exclusively from a validated server-side session and current database records.
- Derive authoritative prices, totals, statuses, approval state and account entitlements from server-side configuration/database logic. Recalculate values on the server; never trust a total or success flag computed by the client.
- Use strict Zod DTOs. Reject or explicitly strip unknown fields according to each endpoint's contract. Never spread an untrusted request object directly into Drizzle `insert` or `update` values.
- Ensure the session's user ID and company ID still match the current user record; reject stale, revoked, cross-tenant or internally inconsistent sessions.
- Keep the production gate and allowlist checks on the server. A client-side redirect or disabled button is usability only, never the access control.
- Enforce object-level authorization for every visit, model, photo, signature, PDF and file operation, including read, update, delete, sync, export and public-link management.

### 3. Authentication, session and authorization abuse

- Build a route-by-route inventory of all API handlers and server actions. Every private route must call the centralized server-side access guard or a documented, equivalent guard.
- Check login, password reset, email verification/resend, Google OAuth callback, logout, account changes, session refresh and 2FA paths for rate limiting, one-time token semantics, expiry, replay and account enumeration.
- A Google/OAuth account must pass the allowlist and all account policy checks before creating a persistent user/session.
- Protect session cookies with HttpOnly, Secure in production, SameSite and narrow Path/Domain settings; rotate/revoke sessions after password or security-factor changes.
- Do not let a password-reset link alone bypass 2FA for an account with 2FA enabled. Recovery must be one-time, rate-limited and auditable.
- Verify that the rate limiter cannot be bypassed through spoofed forwarding headers and that storage has bounded retention/cleanup.

### 4. Web/API exploit resistance

- Audit CSRF exposure for every cookie-authenticated state-changing route. Apply same-origin/Origin checks or a suitable CSRF token strategy where required; do not rely on CORS as CSRF protection.
- Review reflected/stored XSS, unsafe HTML rendering, PDF generation, markdown/HTML conversion and untrusted filenames. Prefer escaped text and avoid unsafe HTML injection.
- Review SSRF and open-redirect surfaces, URL parsing, OAuth redirect targets, webhook destinations and any server-side fetch of user-controlled URLs.
- Keep detailed stack traces, SQL messages, internal IDs and secrets out of public error responses. Log security events without writing passwords, raw session tokens, reset tokens, TOTP secrets or unnecessary personal data.
- Apply request-body, batch, pagination and upload limits before expensive work. Verify actual uploaded bytes/content signatures, not only the browser-supplied MIME type.
- Review security headers and CSP. Any exception such as `unsafe-inline` must be justified and narrowed where feasible rather than removed blindly and breaking the app.

### 5. Dependencies, secrets and deployment configuration

- Run a dependency vulnerability audit against the committed lockfile and document actionable results; avoid blind major-version upgrades.
- Check for secrets in tracked files, client bundles, logs and public environment variables. Rotate any confirmed exposed credential.
- Check production configuration for secure cookies, trusted proxy/IP handling, database least privilege, private object storage, webhook signature/timeout behavior and appropriate error handling.
- Add or improve automated checks that fail on accidental secret commits and unsafe raw SQL patterns, while avoiding brittle false positives.

## Test matrix (required before merge)

1. **SQL injection:** malicious values in every query-bearing field never become SQL syntax; no unexpected rows are returned or modified; schema remains intact.
2. **Mass assignment:** attempts to inject tenant IDs, role/admin flags, verification state, ownership, plan, payment, status and server-managed totals are rejected or ignored; persisted values are derived by the server.
3. **Unauthenticated bypass:** direct HTTP calls to private APIs fail without a valid cookie, even when the UI is bypassed or a client-side flag is forged.
4. **Forged/stale sessions:** random, expired, revoked, malformed and cross-tenant session cookies fail.
5. **IDOR:** user A cannot read, mutate, sign, delete, synchronize, export or attach files to user B's records by changing IDs.
6. **Gate bypass:** changing DOM, route state, localStorage, hidden fields or fetch payloads cannot bypass the development gate or email allowlist.
7. **Auth abuse:** replayed/expired tokens, brute-force attempts, account enumeration and OAuth edge cases follow documented behavior and limits.
8. **CSRF/XSS/redirect/SSRF:** malicious origin, payloads and URLs are rejected or safely handled.
9. **Regression:** existing legitimate flows still work, with `pnpm test` and `pnpm build` passing.

Tests must exercise server endpoints/services, not only React component visibility. Include at least one test that sends a forged JSON request directly to each sensitive endpoint family.

## Proposed code areas to inspect

- `src/middleware.ts` and all route handlers under `src/app/api/**/route.ts`
- `src/lib/auth/**`, especially session validation, access guards, rate limiting, OAuth and account/token flows
- `src/lib/visita/**`, storage helpers, public-link handling, PDF generation and every tenant-scoped query
- `src/lib/db/**`, migrations and any direct `postgres-js` or raw SQL usage
- Any server action, webhook, upload handler and code that reads client-supplied values into database writes

## Compliance and release gate

Because this work changes security/authentication/data processing behavior, follow `AGENTS.md` in the same implementation PR: review/update `src/lib/legal/conteudo.ts`, the relevant `docs/compliance/` dossier and the legal-page date tests. If the current documents do not adequately describe a new obligation, stop and report it to the owner instead of claiming compliance.

Before merge: all tests and build green, migration reviewed, deployment preview smoke-tested, no critical/high unresolved finding introduced, and a concise security changelog recorded. Do not claim a full penetration test or compliance certification from automated checks alone.

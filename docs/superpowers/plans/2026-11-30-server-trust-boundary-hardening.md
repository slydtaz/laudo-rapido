# Security: harden server trust boundaries and exploit resistance

## Objective
Make the server and database the only authorities for identity, permissions, tenant ownership, and sensitive business values. A browser edit, forged JSON body, modified DOM, disabled JavaScript check, or manually replayed HTTP request must never grant access or change protected state.

This is a separate security workstream from TOTP/2FA (#12). It covers general application security and regression protection, not the second-factor feature itself.

## Evidence-based initial review
The sampled production paths use Drizzle query-builder operations and parameterized `sql` template expressions. No confirmed SQL injection was established in the files reviewed so far. The implementation must still complete a repository-wide audit for raw SQL, dynamic identifiers, unsafe query construction, and dependency/runtime attack surface. ORM use is not a substitute for reviewing how untrusted data reaches queries.

A concrete authorization-hardening gap was found in `src/lib/auth/acesso.ts`: `acessoDaSessao()` looks up the user and validates the email allowlist, but returns the tenant stored in the session without checking that it still matches `usuarios.empresaId`. This should be bound to the authoritative user record.

Other areas requiring full route-by-route verification:
- `src/middleware.ts` checks only whether the cookie exists. That is an early routing optimization, not authentication. Every protected page and API must independently validate the session and authorization on the server.
- `src/app/api/v1/auth/login/route.ts` already verifies the password hash on the server and creates a database-backed session; client-side booleans must never replace this flow.
- `src/lib/auth/session.ts` already stores a SHA-256 hash of the opaque session token and uses an HttpOnly cookie. Preserve that design and test expiry, logout, rotation, and revocation.
- `src/lib/visita/acesso.ts` centralizes tenant-scoped lookup for media routes, but every follow-up query must continue to carry the same tenant constraint to avoid future IDOR/BOLA regressions.
- Existing Zod schemas protect several request paths, but every mutation and nested object must be checked for strict parsing, bounds, and mass-assignment.
- The current Content Security Policy still includes `unsafe-inline` for scripts and styles. Review a nonce-based strategy against the actual Next.js rendering paths before changing it; do not break the app merely to remove a token from the header.

## Required work

### 1. SQL injection and database access
- Inventory every query, raw SQL fragment, migration, and dynamic identifier across `src/`, scripts, and tests.
- Keep values parameterized through Drizzle. Prohibit concatenating untrusted values into SQL and prohibit `sql.raw()` with user-controlled content.
- If dynamic table/column/order identifiers are unavoidable, map them through closed, typed allowlists. Never accept SQL syntax from the client.
- Add regression tests with SQL metacharacters and common injection-shaped input. The values must remain literal data, validation must reject invalid identifiers, and no query may broaden its predicate.
- Ensure errors returned to clients do not disclose SQL, schema names, connection strings, or driver details.
- Review database credentials and production role privileges. The runtime role should have only the permissions the application needs; migrations should use a separate privileged credential where the hosting setup allows it.

### 2. Server-authoritative authentication and permissions
- Treat every client-side flag as presentation only: `authenticated`, `senhaValida`, `isAdmin`, `emailVerificado`, `role`, plan/quota values, and disabled/hidden controls are never proof.
- Derive user identity, verified-email state, role, tenant, and permissions from a valid server-side session and authoritative database records on every protected request.
- Fix the session/user tenant binding in `src/lib/auth/acesso.ts`; fail closed when the stored session tenant differs from the current user tenant.
- Audit all protected API routes and server actions for consistent authentication and authorization. Do not rely on middleware cookie presence or front-end navigation guards.
- Validate that each object ID belongs to the authenticated tenant in the same database query that reads or mutates it. Apply this to visits, models, photos, signatures, PDFs, technical files, and future entities.
- Reject or ignore client-supplied identity/authority fields such as `usuarioId`, `empresaId`, `role`, `isAdmin`, `senhaValida`, or `emailVerificado`. Use strict schemas for mutation DTOs to prevent mass assignment.
- Confirm password correctness only by verifying the stored Argon2 hash on the server. Never accept a boolean, front-end state, localStorage value, request header, or DOM attribute as proof that a password is correct.
- Keep the allowlist gate server-side and apply it before issuing an authenticated session where appropriate, as well as at the protected-resource boundary.

### 3. Session, CSRF, and OAuth protections
- Preserve opaque high-entropy session tokens, hashed database storage, HttpOnly/Secure/SameSite cookie attributes, expiration, and revocation.
- Verify session ownership and expiry against the database; rotate or revoke sessions after credential changes and sensitive account changes.
- Add same-origin/Origin validation for state-changing cookie-authenticated requests, with a documented safe policy for missing Origin headers and non-browser clients. Keep OAuth callback handling separate and verify state/PKCE.
- Review logout, account changes, password changes, uploads, and configuration mutations for CSRF and replay behavior.
- Ensure redirects use a trusted configured application origin rather than an attacker-controlled Host value.

### 4. Input validation, resource limits, and abuse controls
- Validate request body size before parsing JSON or multipart content wherever the platform permits.
- Add explicit limits for arrays, nested records, string lengths, file counts, file sizes, and processing time.
- Audit rate limits on login, password reset, verification resend, OAuth entry/callback, upload, PDF generation, and expensive operations.
- Trust client IP information only when it comes from the hosting platform's documented proxy header. Never let an arbitrary client-supplied forwarding header bypass abuse controls.
- Keep rate-limit storage bounded and avoid per-request cleanup work that itself becomes a denial-of-service vector.
- Fail closed when required secrets or security configuration are absent in production.

### 5. XSS, headers, storage, and information leakage
- Inventory unsafe HTML rendering, URL construction, PDF rendering, and user-controlled text flows. Avoid `dangerouslySetInnerHTML` unless content is sanitized with a narrowly defined allowlist.
- Evaluate a nonce-based CSP compatible with Next.js and remove `unsafe-inline` for scripts only when verified not to break hydration, route transitions, or legitimate inline code.
- Review HSTS, frame protections, MIME sniffing, referrer policy, cache controls, and permissions policy.
- Confirm private object storage, authorization before object reads, and no public access paths for visit media.
- Redact credentials, session tokens, reset tokens, OAuth codes, signatures, and personal data from logs and error responses.
- Ensure production bundles and API responses never expose server secrets.

### 6. Dependency and deployment supply-chain checks
- Run production dependency vulnerability checks against the committed lockfile and distinguish exploitable runtime findings from dev-only advisories.
- Review package scripts, install hooks, Node runtime constraints, and build-time environment exposure.
- Add or verify CI checks for dependency audit, typecheck, tests, build, and repository secret scanning where the repository plan supports them.
- Do not claim an audit is complete if an external scanner or provider check could not run.

## Regression test matrix
- A correct-looking client payload with `authenticated: true`, `senhaValida: true`, or `isAdmin: true` still receives 401/403 without a real session and corresponding server-side authorization.
- A forged `empresaId`, `usuarioId`, or role never changes the tenant or privileges derived from the session.
- A session associated with a different company than the user's current database record is rejected.
- A user from tenant A cannot read, modify, sign, download, or attach media to tenant B objects, even after replacing every ID in the request.
- SQL injection-shaped values are treated as data or rejected; they never alter query predicates or return unrelated rows.
- Missing, expired, revoked, malformed, and replayed tokens fail closed.
- Cross-origin state-changing requests are rejected under the documented CSRF policy.
- Oversized, malformed, and deeply nested requests fail with bounded resource usage and safe error responses.
- No secret, password hash, raw token, database error, or private storage credential appears in public JSON, HTML, logs, or generated client bundles.

## Validation and merge criteria
- Add focused regression tests for every fixed finding before merging.
- Run the full `pnpm test` suite and `pnpm build`; run type checking and production dependency audit if available in CI.
- Review every changed route and query against the matrix above.
- Deploy a preview and smoke-test unauthenticated, authenticated, cross-tenant, and malformed-request paths without using real customer data.
- Merge only after CI and preview checks pass. Any unavailable external scanner or test environment must be reported explicitly.

## Scope boundary
Do not combine this PR with the separate TOTP implementation (#12), technical-attachment feature (#15), or visual work. This PR owns general security boundaries and exploit resistance. Do not introduce a claim that SQL injection was found unless the repository-wide review demonstrates a concrete vulnerable query.

## Implemented in this PR

- `src/lib/auth/acesso.ts` now compares the tenant in the session with the current `usuarios.empresaId` from the database. A mismatch fails closed with 403; the value returned to callers comes from the user record.
- The final read in `src/app/api/v1/visitas/[id]/pdf/route.ts` now includes both the visit ID and authenticated tenant in the same SQL predicate, adding defense in depth against IDOR/BOLA.
- Authenticated mutation routes using `acessoOuErro()` now reject an explicit foreign `Origin` and Fetch Metadata marked `cross-site`. Requests without Origin remain accepted for native clients and legacy integrations; this is documented behavior, not a claim that every CSRF scenario has been eliminated.
- Regression tests prove that forged browser flags do not validate a wrong password, a forged tenant does not change ownership, SQL-looking input is stored as literal text, and cross-origin/cross-site authenticated mutations are rejected.

## SQL injection review result

The inspected application query paths use Drizzle's parameterized query builder or tagged `sql` templates. The repository's only identified `sql.raw()` use is the migration runner, which executes version-controlled migration files; table/column identifiers there are fixed constants. No query was found that concatenates request-controlled values into SQL, so no confirmed SQL injection finding is being claimed. The SQL-shaped input regression test is a guard against treating user text as SQL, not proof that a complete penetration test has been performed.

The inspected source tree also did not show direct DOM sinks such as `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`. React's normal text rendering remains escaped. This source review is not a substitute for runtime testing or an external security assessment.

## Explicitly not covered / follow-up work

This PR is a focused trust-boundary hardening slice, not a declaration that the whole application is secure. Separate follow-up work remains for bounded streaming body parsing, CSRF coverage of cookie-based endpoints outside `acessoOuErro()` (including logout), validating deployment proxy headers for rate-limit IPs, CSP nonce migration, storage-access review, database role/credential review, dependency vulnerability scanning, secret scanning, and broader cross-tenant tests for every resource type.

## Validation state

Full test suite and Next.js production build passed on the latest PR head at the time of the run. The Vercel preview returned HTTP 200 for `/api/health` and `/login`, and HTTP 403 for an unauthenticated request to `/api/v1/visitas`. No authenticated customer data was used. Do not merge until the latest CSRF regression-test commit also has green CI and a ready preview.

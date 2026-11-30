# Security hardening — trust boundaries, injection and client tampering

**Status:** implementation in progress. This PR contains two immediate hardenings and regression tests; the remaining checklist is intentionally explicit and is not claimed as completed.

## Threat model

The browser is fully controlled by the person using it. A user can edit JavaScript, React state, DOM attributes, localStorage, IndexedDB, request bodies, query parameters, headers, and the response rendered in their own tab. None of those values proves identity, password validity, account ownership, payment, plan, role, or authorization.

The server must derive identity from the HttpOnly session cookie, validate the opaque token against the session store, look up the user in the database, and derive the tenant from that user. Any sensitive operation must perform authorization again on the server, scoped to the authenticated tenant/resource. A UI lock is only presentation; it is never a security boundary.

## Immediate changes in this PR

1. **Session/tenant consistency:** the access gate now loads the user's actual tenant and only authorizes when it matches the tenant stored in that session row. A mismatched or corrupted session fails closed with 403 for APIs and no access for server pages.
2. **Authentication input contract:** the login body is strict. Client-added fields such as `senhaValida`, `autenticado`, `usuarioId`, `empresaId`, `papel`, or `plano` are rejected; the only credential checked is the supplied password against the stored Argon2 hash.
3. **Regression tests:** a mismatched session tenant cannot pass the gate; spoofed authentication/tenant/role fields cannot produce a session.

## SQL injection

The existing database layer uses Drizzle ORM and parameterized query builders. The audit did not confirm a SQL injection vulnerability in the reviewed revision. The intended invariant is:

- All user-provided values are bound parameters through Drizzle operators or `sql` tagged templates.
- Never concatenate request data into SQL strings.
- Never pass user-controlled strings to `sql.raw`, dynamic table/column names, sort expressions, or SQL fragments.
- Dynamic identifiers must come from an explicit server-side allowlist.
- Add SQL-shaped input regression cases for authentication, search/filter, model fields, and visit payloads; verify the input is treated as data and no unrelated rows/schema are changed.
- Review every new raw SQL use in code review; prefer Drizzle query builders.

## Required security checklist before calling the surface hardened

### Authentication, session and account recovery
- Keep password verification exclusively on the server with Argon2; no client boolean, hidden field, cookie name, query parameter or local flag may bypass it.
- Keep session tokens random, HttpOnly, Secure in production, SameSite, short enough in lifetime, stored only as a hash and revocable server-side.
- Verify session user and tenant consistency on every server gate and protected API.
- Confirm reset tokens are validated, hashed, single-use and time-limited before performing expensive password hashing; rate-limit both IP and account dimensions.
- Ensure 2FA, once enabled, is mandatory for login and reset; email links must never silently bypass the second factor.
- Revoke or rotate active sessions after password changes, 2FA changes, account recovery and sensitive identity changes.
- Keep generic responses for login, resend and recovery to avoid account enumeration.

### Authorization and front-end tampering
- Treat every route as independently protected. Never trust client-supplied `authenticated`, `senhaValida`, `userId`, `companyId`, `tenantId`, `role`, `plan`, `paid`, `status`, `permissions`, or feature flags.
- Derive user and company from the validated session, not form state, request body, localStorage or hidden inputs.
- Re-check ownership on every read, update, delete, download, PDF, photo, signature and sync route. Child resources must be scoped through their parent visit and tenant.
- Use strict Zod DTOs for write operations to reject mass-assignment fields. Preserve explicit server-side field mapping rather than spreading request objects into database writes.
- Enforce state transitions on the server; a client cannot mark a report delivered, verified, paid or approved by sending a new status.
- Add negative tests that tamper with DOM/client state and send forged JSON values directly to APIs. The expected result is 400/401/403/404, never a privileged response or persisted privilege.

### SQL/NoSQL, injection and parsing
- Continue parameterized Drizzle queries. No SQL assembled with string concatenation or untrusted dynamic identifiers.
- Audit every `sql` tagged template and forbid user-controlled `sql.raw` usage.
- Validate type, length, ranges, arrays, dates and enum values at the API boundary; reject unexpected keys.
- Safely parse JSON, multipart forms and file metadata. Bound body size before expensive processing and avoid recursive/complex input denial of service.
- Escape output by default; review all rich text, PDF, HTML, SVG, Markdown and email template rendering for XSS or template injection.
- Prevent path traversal and SSRF; only allow storage object keys owned by the application, never fetch arbitrary user-provided URLs.

### Abuse resistance and infrastructure
- Trust client IP headers only when they are set by a verified hosting proxy; do not assume an arbitrary `x-forwarded-for` value is authentic.
- Use distributed, bounded rate limiting with cleanup/TTL for login, reset, verification, OAuth callbacks, upload and expensive PDF/AI endpoints.
- Enforce upload byte limits, file signatures, image dimensions, file-count limits, safe content-disposition and private object access.
- Verify CSRF/origin protections for cookie-authenticated state-changing routes; keep SameSite as defense in depth, not the only control.
- Keep CSP and security headers; review CORS, cache-control and error handling for sensitive responses.
- Run dependency vulnerability checks and secret scanning in CI. No complete SCA/CVE scan is claimed by this PR.

## Known areas to verify next (not declared fixed here)

- Session tenant consistency (fixed in this PR).
- Reset flow ordering, IP/account limits and invalid-token Argon2 cost.
- Forwarded IP trust model and rate-limit storage cleanup under concurrent traffic.
- OAuth allowlist ordering and account/session creation.
- All protected route and child-resource ownership checks.
- Upload validation and R2 object privacy for every media route.
- CSRF/origin behavior on cookie-authenticated mutations.
- SQL template/raw SQL inventory and dependency CVE scan.
- Strict schemas on every mutating route and no mass assignment.
- 2FA enrollment, challenge, recovery codes, password reset behavior and session revocation.

## Validation required

- Full test suite and production build.
- Targeted negative tests for mismatched tenants, forged auth flags, fake cookies, other-tenant resource IDs and SQL-shaped input.
- Preview deployment must be READY; smoke test public login, protected API without a session, protected API with a valid session and tenant mismatch.
- No merge if CI fails or the deployment behavior cannot be verified.

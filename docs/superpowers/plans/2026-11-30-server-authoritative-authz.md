# Server-authoritative authentication and authorization hardening

## Goal

Make the server the only authority for authentication, password validity, account status, tenant membership, and access decisions. Browser state is presentation only. Editing React state, local storage, hidden inputs, DOM attributes, request JSON, query strings, or client-side validation must never create or extend access.

## Confirmed code locations and findings

- `src/middleware.ts`: intentionally performs only a cookie-presence check in Edge middleware. Its comment correctly states that the real validation belongs in layouts and API handlers. Treat this as a navigation optimization, never as an authorization boundary.
- `src/lib/auth/acesso.ts`: `acessoDaSessao()` currently loads only `usuarios.email`, checks the allowlist, and returns `empresaId` from the session record. It does not compare the persisted `usuarios.empresaId` with `sessao.empresaId`. This is a concrete tenant-binding gap: a stale or inconsistent session record can supply a tenant that is not the user's current tenant.
- Protected API handlers generally call `acessoOuErro()`; this must be verified across every route, including newly added routes.
- `src/app/api/v1/auth/login/route.ts` already verifies the password with Argon2 on the server and checks verified email before creating a session. Preserve this model. Never accept a client field such as `senhaValida`, `passwordCorrect`, `autenticado`, `isAdmin`, `role`, `empresaId`, or `verified` as proof.
- `src/lib/auth/session.ts` already generates 256-bit opaque tokens and stores SHA-256 hashes. Preserve hashed-at-rest storage and expiration.
- `src/app/api/v1/conta/senha/route.ts` calls the domain service that verifies the current password server-side. Add negative tests that tampering with client UI state or omitting/changing the current password cannot bypass that check.

## Implementation scope

1. Bind every session to the current database user and tenant. Fail closed when the user is missing, unverified where verification is required, allowlist-rejected, or the session tenant differs from `usuarios.empresaId`.
2. Audit every private page and API handler. Each protected server entry point must call the shared gate; no client-only route guard counts.
3. Derive user ID, company ID, role/permissions, and verification status exclusively from the validated server session/database. Ignore or reject client-supplied authority fields.
4. Keep password hashing and comparison server-only. Only the server may mint a session after the actual Argon2 check (or a fully validated OAuth flow). No demo path or frontend flag may mint a production session.
5. Verify object-level tenant ownership on every read, write, PDF, photo, signature, export, and future technical-file endpoint. Prefer a single helper that combines the resource ID and tenant in one query.
6. Add tests for forged body fields, altered query values, invalid/expired cookies, missing users, tenant mismatch, password mismatch despite UI/client flags, and direct API calls without the UI.
7. Ensure sensitive responses are not cached and errors do not expose password hashes, session tokens, or account existence.

## Acceptance criteria

- A browser-only change to DOM, React state, local storage, disabled buttons, hidden fields, or route state cannot authenticate a visitor.
- Sending `{"senhaValida":true}`, `{"autenticado":true}`, a forged `empresaId`, or an invented role in a request does not grant access or cross tenants.
- A valid session for tenant A cannot read or mutate tenant B data, even if the client changes IDs and fields.
- The server rejects stale sessions after password changes/logout and rejects mismatched user/tenant bindings.
- Tests cover every protected route family; CI, production build, and preview smoke tests pass.

## Security notes

Do not confuse a hidden button with authorization. Do not put credentials or tokens in local storage. Do not weaken OAuth state/PKCE. Keep the existing intentional `/em-desenvolvimento` gate and fail-closed allowlist behavior.

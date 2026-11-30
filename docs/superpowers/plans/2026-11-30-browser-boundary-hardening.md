# Browser and request-boundary exploit hardening

## Goal

Harden the app against attacks that exploit trust in browser state, cross-site requests, unsafe rendering, untrusted redirects, proxy headers, and uploaded content.

## Confirmed code locations and observations

- `src/middleware.ts` gates page navigation based on cookie presence only; real authorization must remain server-side.
- Production responses currently send a CSP that includes `'unsafe-inline'` for scripts and styles. This may be required by the current Next.js rendering strategy, so replace it only after nonce/hash compatibility has been tested.
- `src/lib/auth/rate-limit.ts` is the shared rate-limiting boundary. Review how client IP is derived behind the Vercel proxy, whether untrusted forwarded headers can be spoofed, how keys are stored, and whether old counters expire.
- Upload paths include `src/app/api/v1/visitas/[id]/fotos/route.ts` and sync handling. The separate technical-attachments feature must follow the same hardened upload contract.

## Attack surfaces to audit

1. **CSRF:** cookie-authenticated state-changing endpoints. Validate the request origin/host against the configured application origin and use Fetch Metadata as defense in depth. Keep SameSite cookies and OAuth state/PKCE. Do not break legitimate offline sync or same-origin clients.
2. **XSS:** React escaping, HTML generation for PDFs, markdown/rich-text renderers, unsafe URL schemes, and any `dangerouslySetInnerHTML`. Treat visit content, filenames, and technical-file metadata as untrusted.
3. **CSP and headers:** move toward nonce/hash-based script policy compatible with Next.js; retain `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, HSTS, nosniff, and a deliberate frame policy. Avoid broadening `connect-src` or `frame-src` without a concrete need.
4. **Open redirects and OAuth:** redirect destinations must be same-origin or explicitly allowlisted. Preserve one-time state and PKCE validation.
5. **SSRF and path traversal:** no user-controlled URL should be fetched by the server without strict protocol/host policy. Object keys must be generated server-side; never derive storage paths from raw filenames or traversal segments.
6. **Uploads:** enforce size/count caps, content signatures, safe allowlists, opaque storage keys, private access, and safe download headers. Reject executable and active-content formats by default.
7. **Rate limiting and proxy trust:** accept forwarded client IP only from trusted proxy infrastructure, normalize safely, expire old keys, and avoid storing raw personal identifiers unnecessarily.
8. **Error and secret handling:** return generic client errors and keep secrets, token values, stack traces, and raw provider responses out of logs and API payloads.

## Acceptance criteria

- Cross-site state-changing requests are rejected without breaking same-origin app flows.
- Untrusted content cannot execute as script in the app or exported PDF.
- Redirects cannot send a user to an attacker-controlled origin.
- Upload endpoints reject oversized, spoofed, executable, or active files even when Content-Type is forged.
- Rate limiting cannot be trivially bypassed by spoofing forwarded headers and old keys are bounded/expired.
- Regression tests cover the relevant attack classes; CI, build, and preview smoke tests pass.

## Scope discipline

Do not bundle an unrelated redesign into this work. Do not promise malware detection unless a scanner is actually integrated and configured. Keep the intentional development allowlist gate unchanged.

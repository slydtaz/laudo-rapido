# OpenCode execution map: interface completion and security PRs

## Purpose
This document is the starting point for the OpenCode agent. It coordinates the existing PRs and prevents duplicated work. It is not a substitute for reading the source code, branch diffs, `AGENTS.md`, and the relevant plan in each PR.

## Mandatory global instructions
1. Read the repository's `AGENTS.md` before any modification. Its legal/privacy/compliance checklist is mandatory for code, UI text, configuration, security, authentication and data-flow changes.
2. Inspect the current `main`, each target branch, open PRs, branch ancestry and recent commits. Some existing PR branches were created from an older main commit; rebase/update carefully and preserve all work. Never force-push or overwrite unknown changes.
3. Treat plan-only PRs as unimplemented. Do not report a vulnerability fixed just because a plan or test exists.
4. Confirm findings from code and reproducible behavior. Distinguish confirmed vulnerabilities, hardening opportunities, not-applicable items and items blocked by provider access.
5. Implement changes in their existing dedicated branches. Keep each PR scoped. Add regression tests. Run `pnpm test` and `pnpm build` after relevant changes and report actual exit codes. If a command cannot run, mark NOT RUN.
6. Update compliance documents and `VIGENCIA` in the same branch whenever required by `AGENTS.md`. If an external legal/business decision is needed, stop only that change and report it.
7. Do not use production data, real payment flows or destructive production operations. Do not rotate secrets, rewrite Git history or change external provider settings without explicit owner authorization.
8. Do not merge any PR or push to `main`. Keep PRs draft until implementation, tests, build and preview/review are complete.

## Interface work

| PR | Branch | Scope | Current state / next action |
|---|---|---|---|
| #13 | `ui/restore-visible-motion-gradients` | Ambient gradients, hero glow, motion and reduced-motion behavior | CSS stacking fix and static regression assertions were added. Validate preview visually on desktop/mobile, light/dark and reduced-motion. Run tests/build. |
| #14 | `ui/mobile-navigation-indicator` | Active navigation indicator alignment | Centered pseudo-element indicator and static assertions were added. Validate actual scroll clipping, keyboard focus, language/zoom and breakpoints. Run tests/build. |
| #16 | `ui-theme-i18n-consistency` | Theme and language consistency | Plan-only. Audit every route, component, dialog, toast, loading/error/empty state and dynamic text. Fix only confirmed hardcoded strings/fixed colors; preserve user content and semantic CSS tokens. Add cross-language/theme regression coverage. |

Do not declare #13/#14 complete based only on CSS string assertions. Visual preview is required. The Vercel checks on the latest #13/#14 commits were pending at the time this map was created.

## Security and feature work

| PR | Branch | Scope | Dependencies / next action |
|---|---|---|---|
| #12 | `security/totp-two-factor-auth` | Authenticator-based 2FA, recovery and reset flows | Audit full auth flow and migrations. Verify single-use challenges, encrypted TOTP secrets, recovery-code hashing, rate limits and session invalidation. |
| #17 | `security/server-authoritative-hardening` | Server-side authorization, tenant ownership, strict DTOs, business logic | Broad coordinating scope. Delegate SQL-specific work to #20, browser exploit boundaries to #21/#24 and database/storage secrets to #25. |
| #20 | `security/sql-injection-hardening` | SQL/Drizzle query construction and injection resistance | Inventory all SQL and dynamic identifiers. Coordinate findings with #17. |
| #21 | `security/browser-boundary-hardening` | XSS/CSP, SSRF, redirects, uploads, CORS, rate limiting, safe errors | Coordinate CSRF implementation with #24. Avoid generic CSP changes that break Next.js. |
| #24 | `security/csrf-boundary-hardening` | Origin/Sec-Fetch-Site, cookie mutation boundaries and tenant-scoped PDF access | Existing implementation and tests are present. Review all cookie-authenticated mutation routes, body limits and logout. |
| #25 | `security/database-and-secrets-audit` | PostgreSQL/Drizzle, R2, environment secrets and least privilege | Plan-only. Confirm live providers and runtime/migration privileges. Do not assume Supabase or rotate secrets. |
| #26 | `security/continuous-security-controls` | Dependency audit, secret scanning, SAST and GitHub Actions | Plan-only. CI already runs tests/build. Add only proportionate checks and least-privilege permissions. |
| #27 | `security/payment-webhook-readiness` | Payment/webhook trust boundary | Plan-only. First prove whether payment integration exists. If absent, record NOT APPLICABLE TODAY and do not add a provider. |
| #15 | `feature/technical-attachments` | Separate technical attachments from photos/signatures | Feature plan-only. Implement secure allowlisted file handling, private storage, tenant ownership and offline sync; treat as feature work, not a substitute for #21 upload hardening. |

## Histórico já verificado: não duplicar

Os PRs abaixo estão fechados e merged; suas alterações já foram incorporadas em `main`:
- #1 navegação compartilhada/acabamento visual
- #2 redefinição de senha
- #3 emissão atômica e throttling de tokens de e-mail
- #4 allowlist Google antes de provisionar conta
- #5 HMAC/privacidade de identificadores de rate-limit
- #6 validação server-side de uploads
- #7 mídia privada no R2 e resolução server-side para PDF
- #8 hash de tokens de sessão em repouso
- #9 e-mail verificado para login por senha
- #10 ownership de tenant para modelos de visita
- #11 remoção de payload sincronizado do armazenamento local
- #19 autenticação/autorização server-authoritative
- #23 contrato estrito de login contra propriedades forjadas

Os PRs #18 e #22 estão fechados sem merge. Inspecione o motivo do fechamento e os diffs antes de reutilizar qualquer parte. Não reabra nem replique trabalho sem identificar uma pendência concreta.

## Additional existing branches to inspect before new work
The repository already has branches named:
- `security/hash-session-tokens`
- `security/model-tenant-ownership`
- `security/private-media-storage`
- `security/server-authoritative-authz`
- `security/server-trust-boundaries`
- `security/server-trust-boundary-hardening`
- `security/sql-injection-hardening-v2`
- `security/strict-login-contract-and-compliance`
- `security/verified-email-login`
- `fix/atomic-email-token-throttle`
- `fix/google-allowlist-before-provision`
- `fix/hmac-rate-limit-privacy`
- `fix/reset-password-abuse`
- `fix/server-upload-validation`

Before creating another PR, inspect whether each branch has an open, merged or closed PR and whether its implementation is already in `main`. Do not duplicate merged work or assume a branch without an open PR is abandoned.

## Suggested execution order
1. Reconcile branch ancestry and inspect all existing PRs/branches.
2. Finish #13 and #14 visual validation, then implement #16.
3. Review #12 authentication/2FA and #17 server-authoritative authorization.
4. Complete #20 SQL and #24 CSRF, then #21 browser attack surface.
5. Complete #25 database/secrets and #26 automated checks.
6. Complete #27 as an audit; mark not applicable if no gateway exists.
7. Implement #15 feature only after upload/storage security requirements are aligned with #21/#25.
8. Produce one consolidated report with actual findings, severity, fixes, test results, external configuration tasks, dependencies and residual risks.

## Required per-PR report
- Confirmed issue and severity (or explicitly NOT APPLICABLE / no finding).
- Root cause and affected files/routes/data.
- Exact changes and why they fix the issue.
- Regression tests and actual results.
- Build/CI/preview status.
- Migrations, environment variables and external dashboard actions.
- Compliance updates required by `AGENTS.md`.
- Residual risk, rollback plan and dependencies.

No merge is authorized by this map.

# Security handoff: payment and webhook readiness

## Status
Planning-only audit. Do not add a payment provider, create a checkout flow or process real money in this PR.

## Baseline observed
- The current plan catalog in `src/lib/saas/planos.ts` contains informational plan prices and explicitly describes them as future billing values.
- The inspected `package.json` does not show an Asaas, Mercado Pago, Stripe or other payment SDK.
- The current user-provided security brief asks for payment/webhook validation, but the repository evidence inspected so far does not establish that a payment integration currently exists.

## OpenCode agent mission
Confirm the full repository state before deciding whether this scope is applicable.

### 1. Discover whether payments exist
- Search all routes, server actions, database schema/migrations, environment variables, scheduled jobs, external API clients and frontend flows for payment, checkout, subscription, invoice, billing, webhook and entitlement handling.
- Inspect Git history and open branches/PRs for an existing or partially implemented provider integration.
- Identify the actual provider only if supported by code/configuration evidence.
- If no payment integration exists, record this section as NOT APPLICABLE TODAY, list the evidence searched, and do not invent a webhook endpoint or install a payment SDK.

### 2. If an integration is found
- Read the provider's current official documentation before changing implementation.
- Verify webhook authenticity using the provider's documented signature/secret/timestamp mechanism. Do not invent headers or signature algorithms.
- Verify event-to-order/user association, amount, currency, environment, payment status and allowed state transitions on the server.
- Add idempotency and replay protections consistent with the provider's documented event identifiers and delivery semantics.
- Make state changes atomic and safe under concurrent delivery and out-of-order events.
- Ensure the browser cannot mark an order paid, unlock a plan or grant entitlements by changing client state, request fields or local storage.
- Store provider credentials only in server-side secret storage. Redact tokens and sensitive payload fields from logs.
- Use sandbox accounts/mocks only. Never create or settle real payments during testing.

### 3. Future integration guardrails
If no provider exists, document the minimum architecture contract for a future integration without adding implementation:
- server-created checkout/payment intent;
- immutable server-side expected amount and currency;
- verified webhook as the source of payment state;
- idempotent event ledger and safe state machine;
- reconciliation path for delayed/missing events;
- no entitlement granted from a success redirect;
- sandbox-first test plan and operational secret rotation procedure.

## Required evidence and tests
- Provide a repository search inventory and cite exact paths.
- If applicable, add negative tests for invalid signatures, duplicate/replayed events, mismatched amount/currency, unknown order, wrong user, out-of-order events and client-forged paid state.
- If not applicable, add no fake tests for a nonexistent integration; document the evidence and future acceptance criteria.
- Run the relevant test suite and build after implementation. Record actual commands/results; otherwise mark NOT RUN.

## Compliance gate (AGENTS.md)
Any future payment, pricing, subscription, billing, legal text or personal-data change must follow the permanent compliance checklist in `AGENTS.md`. Do not change advertised prices, legal promises or start charging as part of this PR.

## Safety constraints
- Never work on `main`; do not merge.
- No real payments, production webhooks or production data changes.
- No provider credentials in code, issues, logs or fixtures.
- Do not introduce a provider or payment feature merely to satisfy this audit.
- If payment functionality is absent, the correct result is a documented NOT APPLICABLE, not speculative code.

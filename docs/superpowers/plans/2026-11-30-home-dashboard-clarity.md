# Home Dashboard Clarity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refine the technician home page into a focused operational starting point with honest local metrics, clear hierarchy, and purposeful motion.

**Architecture:** Keep all data retrieval in the existing offline queue/session flow. Add an explicit loading/ready/error state in the client page, translate its copy through the existing dictionary, and keep visual refinements in the existing global token system.

**Tech Stack:** Next.js 15, React, TypeScript, Tailwind CSS v4, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-30-home-dashboard-clarity.md`

## Global Constraints
- Do not change backend routes, authorization, tenant boundaries, IndexedDB schema or sync behavior.
- Do not add dependencies.
- Preserve pt-BR, en, es, fr and de.
- Preserve light/dark theme tokens and reduced-motion preferences.
- Keep the persistent navigation as the source of links to history, settings and plans.
- No merge to main.

## Review Focus
1. Session response has no `empresaId`: treat as unavailable, not as an empty tenant.
2. IndexedDB query rejects: render recoverable error, not zero.
3. Genuine empty queues: render a real zero only after successful reads.
4. Retry after an error: reload both local counters without duplicating subscriptions or changing tenant.
5. Long translations and 320px viewport: cards and hero must not overflow or collapse hierarchy.

---

### Task 1: Lock the home-screen behavior with regression tests

**Files:**
- Create: `tests/home-page.test.tsx`

**Interfaces:**
- Consumes: current `HomePage`, `ProvedorPreferencias`, `pendenciasRestantes(empresaId)`, `entregasSalvas(empresaId)`.
- Produces: tests for loading, successful local counts, and error recovery.

- [ ] Write tests for loading status, local counts plus no duplicate quick-access links, and retry after a failed session read.
- [ ] Run the targeted test through GitHub Actions and confirm failures are the expected missing behaviors.
- [ ] Keep this first commit test-only.

### Task 2: Implement honest local summary states

**Files:**
- Modify: `src/app/(app)/page.tsx`
- Modify: `src/lib/i18n/dicionario.ts`

**Interfaces:**
- Consumes: existing `pendenciasRestantes(empresaId): Promise<number>` and `entregasSalvas(empresaId): Promise<EntregaLocal[]>`.
- Produces: `StatusResumo = 'loading' | 'ready' | 'error'`, a retryable `carregarResumo()`, and localized status text.

- [ ] Implement loading/ready/error state with tenant ID validation and independent local queue reads.
- [ ] Remove the silent zero fallback on session or IndexedDB failure.
- [ ] Localize connectivity language to avoid promising automatic upload merely because the browser is online.
- [ ] Add localized copy for device-local context, loading, failure and retry in all five languages.
- [ ] Run the targeted tests and full CI; expected: all tests and production build pass.

### Task 3: Redesign the home information hierarchy and motion

**Files:**
- Modify: `src/app/(app)/page.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: Task 2's summary state and existing semantic theme/motion tokens.
- Produces: compact hero with one dominant action, two consistent metric cards, compact skeleton/error states, and no duplicate navigation tiles.

- [ ] Replace the nested two-number summary panel with two equal, conventional metric cards.
- [ ] Remove the history/settings/plans shortcut card grid; persistent navigation already exposes those destinations.
- [ ] Confine animated gradient motion to the hero; make the global ambient background static and preserve both reduced-motion mechanisms.
- [ ] Add mobile breakpoints for 320px, tablet and desktop layouts.
- [ ] Re-run targeted tests, full suite and production build; inspect CI output.


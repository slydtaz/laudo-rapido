# Melhorias de interface mobile e tablet — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans para executar tarefa por tarefa.

**Goal:** Melhorar navegação, toque e espaçamento do app/admin/home em celular e tablet sem alterar o desktop.

**Architecture:** A navegação móvel vira barra inferior fixa (dock flutuante em tablet) via CSS no shell existente; a folha "Mais" ganha puxador e alvos de 44px; rodapé/toasts/banner/content ganham folgas para a barra. Ajustes pontuais de admin e home pública.

**Tech Stack:** Next.js 15 (App Router), React 19, CSS global/Tailwind v4 em camadas, Vitest + Playwright.

**Spec:** `docs/superpowers/specs/2026-12-17-melhorias-ui-mobile-tablet-design.md`

## Global Constraints

- Manter identidade visual, paletas e rotas; sem novas dependências.
- Não alterar desktop >860px do app.
- Barra inferior sempre abaixo do backdrop da folha (`app-sheet-backdrop` z-index 90) e respeitando `env(safe-area-inset-bottom)`.
- Alvos de toque da folha/abas ≥44px; `touch-action: manipulation`.
- Não expor dados novos nem alterar APIs; mudanças visuais/UX apenas.

## Review Focus

- Rodapé legal e toasts não podem ficar cobertos pela barra inferior em 390/768/820px.
- Folha "Mais" deve continuar bloqueando scroll do fundo e rolando o próprio conteúdo.
- Em 360px as 5 abas não podem estourar horizontalmente nem cortar rótulos.
- Em tablet 768/820px o dock não pode sobrepor o conteúdo final nem o rodapé.
- Inputs do admin em ≤760px não podem causar zoom no iOS (font-size ≥16px) e botões devem ter ≥44px.

---

### Task 1: Barra inferior de navegação (celular + dock tablet)

**Files:**
- Modify: `src/app/globals.css`
- Test: `tests/ui-mobile-tablet.test.ts`

**Interfaces:**
- Consumes: markup existente `.app-mobile-nav` com 5 `.app-nav-link`.
- Produces: classes/estados existentes; nenhuma mudança de API.

- [ ] **Step 1: Escrever teste de regressão**
  ```ts
  const css = readFileSync('src/app/globals.css', 'utf8')
  expect(css).toMatch(/@media \(max-width: 860px\)[\s\S]*\.app-shell \.app-mobile-nav\s*\{[^}]*position:\s*fixed/)
  expect(css).toMatch(/\.app-shell \.app-mobile-nav\s*\{[^}]*bottom:\s*0/)
  expect(css).toMatch(/safe-area-inset-bottom/)
  ```
- [ ] **Step 2: Rodar teste e ver falhar** (`npx vitest run tests/ui-mobile-tablet.test.ts`)
- [ ] **Step 3: Implementar CSS**
  - Adicionar bloco final unlayered em `globals.css` para `@media (max-width: 860px)`:
    `.app-shell .app-mobile-nav` fixo no rodapé (`position: fixed; inset: auto 0 0 0; z-index: 60; grid-template-columns: repeat(5, minmax(0,1fr)); min-height: 56px; padding: 4px 6px max(4px, env(safe-area-inset-bottom)); border-top; border-bottom: 0; box-shadow; touch-action: manipulation`).
  - Em `(min-width: 641px) and (max-width: 860px)`: dock flutuante `width: min(560px, calc(100% - 24px)); left: 50%; right: auto; bottom: max(10px, env(safe-area-inset-bottom)); transform: translateX(-50%); border: 1px solid var(--deep-line); border-radius: 18px; padding: 5px;`.
  - Ajustar `.app-shell .app-mobile-nav .app-nav-link` (min-height 52px, gap 4px, font-size 9.5px, border-radius 12px), ícone 20px, ativo com pill.
  - `body:has(.app-shell) > footer` em ≤860px: `padding-bottom: calc(88px + env(safe-area-inset-bottom))`.
  - `body:has(.app-shell) .toast-stack` em ≤860px: `bottom: calc(88px + env(safe-area-inset-bottom)) !important`; com `.db-banner` somar altura.
  - `body:has(.app-shell) .db-banner` em ≤860px: `bottom: calc(84px + env(safe-area-inset-bottom))`.
- [ ] **Step 4: Rodar teste e ver passar.**
- [ ] **Step 5: Commit** (`feat(ui): usa barra inferior de navegação no mobile e tablet`).

### Task 2: Folha "Mais" com puxador, alvos 44px e safe area

**Files:**
- Modify: `src/components/NavegacaoApp.tsx`, `src/app/globals.css`
- Test: `tests/ui-mobile-tablet.test.ts`, `tests/mobile-sheet.test.tsx`

**Interfaces:**
- Consumes: `.app-sheet` existente; nenhum estado novo.
- Produces: `<span className="app-sheet-grabber" aria-hidden="true" />` antes do cabeçalho.

- [ ] **Step 1: Adicionar teste de estrutura e CSS**
  - Renderizar `NavegacaoApp` (padrão de `tests/mobile-sheet.test.tsx`), abrir "Mais" e esperar `.app-sheet-grabber`.
  - CSS contém `.app-sheet-grabber`, `.app-sheet-grupo-links .app-nav-link { min-height: 44px }`, `.app-sheet-opcao { min-height: 44px }`, `padding-bottom: calc(24px + env(safe-area-inset-bottom))`.
- [ ] **Step 2: Rodar teste e ver falhar.**
- [ ] **Step 3: Implementar**
  - JSX: inserir `<span className="app-sheet-grabber" aria-hidden="true" />` no início de `<section className="app-sheet">`.
  - CSS: puxador 40×4px centralizado (display none no desktop >860px); cabeçalho com close 44×44; links/opções 44px; conteúdo com safe-area; `overscroll-behavior: contain` mantido.
- [ ] **Step 4: Rodar `tests/mobile-sheet.test.tsx` e `tests/ui-mobile-tablet.test.ts`.**
- [ ] **Step 5: Commit** (`feat(ui): refina folha Mais e alvos de toque`).

### Task 3: Espaçamento do app, admin e home em telas pequenas

**Files:**
- Modify: `src/app/globals.css`, `src/app/admin/admin.css`, `src/app/(publico)/apresentacao/apresentacao.css`
- Test: `tests/ui-mobile-tablet.test.ts`

- [ ] **Step 1: Adicionar asserções de CSS**
  - Conteúdo do app com `padding: 16px 16px 28px` em ≤640px e `padding: 20px 24px 32px` em 641–860px.
  - Admin em ≤760px com `font-size: 16px` em inputs/selects e botões `.admin-btn` min-height 44px.
  - Home pública ≤479px com `.lp-section { padding-block: 2.6rem; }`.
- [ ] **Step 2: Rodar teste e ver falhar.**
- [ ] **Step 3: Implementar os blocos CSS finais (unlayered) sem mexer no desktop.**
- [ ] **Step 4: Rodar testes direcionados e `npx tsc --noEmit` (sem erros em src/).**
- [ ] **Step 5: Commit** (`feat(ui): ajusta espaçamento e toque no mobile/tablet`).

### Task 4: Verificação visual, build e publicação

**Files:**
- Verify: `tests/ui-mobile-tablet.test.ts`, `tests/rodape-legal.test.tsx`, `tests/mobile-sheet.test.tsx`, suíte completa, build.
- Verify visual: Playwright em 390×844, 768×1024, 820×1180, 1024×768, 1440×900.

- [ ] **Step 1: Rodar testes direcionados e suíte completa (`npx vitest run --maxWorkers=6`).**
- [ ] **Step 2: Rodar `npm run build`.**
- [ ] **Step 3: Subir laboratório local descartável, aplicar build atual e verificar com Playwright:**
  - navegação inferior/dock sem overflow em 390/768/820;
  - abas com 5 itens, rótulos legíveis, alvos ≥44px;
  - folha "Mais" abrindo, rolando conteúdo, sem rolar fundo e sem sobrepor rodapé em celular/tablet;
  - rodapé legal e toasts visíveis acima da barra;
  - home pública 390/768/820/1024/1440 sem regressões.
- [ ] **Step 4: Revisar diff e apostar em commit + push para `main` e `integration/doop-semi-main`, aguardar deploy Vercel e conferir produção pública em PC/tablet/celular.**

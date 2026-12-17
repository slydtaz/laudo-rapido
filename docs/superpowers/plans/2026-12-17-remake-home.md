# Remake da homepage pública - plano de implementação

**Status:** aprovado - revisado por agente principal em 2026-12-17

**Goal:** redesenhar a homepage pública com a direção "dossiê de campo", removendo o conteúdo
oculto por scroll-reveal, as animações infinitas, a faixa redundante e o bug de contraste, sem
alterar rotas, textos honestos, SEO ou os contratos dos testes.

**Architecture:** `HomeApresentativa` continua um Server Component estático (sem `'use client'`),
com dados derivados de `CATALOGO_PLANOS`; `apresentacao.css` segue escopado por `.lp-` e só usa
tokens do tema. A mudança é de marcação e CSS.

**Spec:** `docs/superpowers/specs/2026-12-17-remake-home-design.md`

## Global Constraints

- Sem deploy/push; revisão do dono antes.
- Não alterar testes existentes; preservar contratos de DOM/CSS citados na spec.
- Sem novas dependências, fontes ou imagens; só tokens do tema.
- Sem `animation: … infinite`; `[data-motion='reduzido']` e `prefers-reduced-motion` desligam
  animações/transições.
- Textos honestos: sem promessas de cobrança com billing desligado; sem termos proibidos.

## Review Focus

- Contraste do painel de privacidade e dos textos em painéis profundos.
- Conteúdo visível sem rolagem (sem `lp-rv`/scroll-driven) e sem overflow em 320/390/768/820/1024/1440
  nos temas claro e escuro.
- Navegação do cabeçalho em 320–359 px e em 760–899 px sem corte nem sobreposição.
- FAQ abrindo/fechando por clique e teclado com foco visível; movimento reduzido funcional.

---

### Task 1: Marcação da home

**Files:** `src/components/HomeApresentativa.tsx`

- Remover `lp-rv` e `DESTAQUES`/faixa `lp-trust`.
- Hero: ficha do laudo com `.lp-mock-clip`, `.lp-mock-meta` (Cliente/Registro) e rótulos.
- Seções: `.lp-eyebrow-num` 01–05.
- Recursos: `.lp-card-num` decorativo.
- Como funciona: container `.lp-steps-layout` + `.lp-step-body`.
- Dúvidas: marcador antes do `<span>` no `summary`.
- Remover `lp-btn-glow` (brilho desativado globalmente).

### Task 2: CSS da home

**Files:** `src/app/(publico)/apresentacao/apresentacao.css`

- Reescrita com o sistema visual da spec (base, cabeçalho, botões, hero, ficha, seções, recursos,
  como funciona, planos, privacidade, dúvidas, CTA, responsivo, movimento).
- Corrigir `.lp-main .lp-privacy-title { color: var(--on-deep) }`.
- Remover animações infinitas; manter `lp-assinatura` e `lp-queuar` finitos.
- Manter blocos de media query e regras exigidas pelos testes.
- `@media (max-width: 359px)`: nav em uma linha e shell 16px.

### Task 3: Verificação local

- `npx vitest run tests/home-apresentativa.test.tsx tests/home-mobile.test.ts tests/ui-mobile-tablet.test.tsx tests/icones-site.test.ts`
- Playwright: screenshots e medições em 320/360/390/430/768/820/1024/1440, claro/escuro; overflow,
  sobreposição de cabeçalho, contraste, animações infinitas, movimento reduzido, FAQ.
- `npx tsc --noEmit` (sem novos erros na home) e `npm run build` (com dev server parado).
- Suíte completa com `--maxWorkers` reduzido para evitar timeout de PGlite.

### Task 4: Revisão independente e registro

- `code-review`: eixos Standards e Spec em subagentes paralelos (ponto fixo `HEAD`).
- Corrigir achados; reexecutar verificações.
- Atualizar `docs/verificacoes/` (estado verificado + hashes) e marcar docs como aprovados após
  revisão real.
- Commit local (sem push).

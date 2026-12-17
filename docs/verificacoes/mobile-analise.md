# Análise mobile (2026-12-17)

**Status:** verificado localmente (sem deploy) — 7 larguras públicas + 11 telas do app logado

## Arquivos alterados nesta rodada

| Arquivo | Hash SHA-256 |
|---|---|
| `src/components/AdminEntryCard.tsx` | `D3020BADDEF6F149D67C6E6365B86AC9CA0CE11039EE31CBE85F6DDE990A3755` |
| `src/app/globals.css` | `87A5DC6089F79651ED73F38984036A55229D7F538DC22833359AA89465D151E7` |

## O que foi analisado (Playwright, build de produção local, 3017)

### Home pública (`/` → `/apresentacao`)

- Larguras: 320×568, 360×740, 375×667, 390×844, 412×915, 430×932, paisagem 568×320,
  667×375 e 844×390; claro e escuro.
- Resultado: `scrollWidth - clientWidth = 0` em todas; nenhum elemento visível fora da viewport;
  nenhum texto cortado (sem `ellipsis`); navegação em 1 linha; cabeçalho sem sobreposição; alvos
  de 44 px na nav/CTA/marca; fontes Sora + DM Sans carregadas.
- Âncoras (`#recursos`, `#como-funciona`, `#planos`, `#privacidade`, `#duvidas`): clique rola e
  posiciona a seção a 12 px do topo (scroll-padding de 0.75rem).
- FAQ: abre/fecha por toque, dois itens abertos ao mesmo tempo sem overflow (altura da resposta
  142 px em 390); foco por teclado com outline `solid 2px`.
- Escalas de texto `grande` (17 px) e `extra` (18 px): sem overflow em `/`, `/apresentacao`,
  `/visitas/nova`, `/planos`, `/configuracoes`.
- Único ponto pequeno: em ≤359 px a nav usa `0.66rem` (≈10,6 px) e `line-height: 1.1` para caber
  em uma linha em 320 px — legível, porém pequena (observação de design, não erro funcional).

### Páginas públicas secundárias (390×844)

`/login`, `/registro`, `/esqueci-senha`, `/convite/codigo`, `/documentos?doc=privacidade`,
`/documentos?doc=termos`, `/documentos?doc=cookies`, `/offline`, `/verificar-email`:
sem overflow horizontal, sem texto cortado, inputs ≥16 px (sem zoom automático no iOS), um `h1`
por página. `/convite/codigo` e `/offline` fora do índice por `robots.ts` (esperado).

### App logado (conta preview) — 390×844 e 320×568

- Rotas: `/`, `/visitas` (`/laudos` redireciona para `/visitas`), `/visitas/nova`, `/modelos`,
  `/planos`, `/conta`, `/conta/seguranca`, `/conta/excluir`, `/organizacao` e subpáginas
  (`pessoas`, `convites`, `papeis`, `atividade`, `configuracoes`, `propostas`), `/organizacoes`,
  `/configuracoes`, `/feedback`, `/compartilhados`.
- Resultado: sem overflow horizontal e sem texto cortado em 320 e 390; barra inferior fixa
  (61 px), itens 60×52; rodapé legal acima da barra (links 665–709 vs barra em 783); folha "Mais"
  ocupa 390×760, botão fechar 44×44, links 44 px; tutorial de primeiros passos cabe em 320×568
  sem overflow; idioma inglês sem overflow em 8 rotas.
- `/visitas/nova`: campos e botões ≥44 px; conteúdo inferior não fica coberto pela barra.

## Erros encontrados e corrigidos

1. **`AdminEntryCard` fazia prefetch de `/api/v1/conta/admin/entrada`** — o `<Link>` disparava o
   endpoint ao abrir a home logada, gerando token de admin sem clique e 2 erros de console
   (`ERR_SSL_PROTOCOL_ERROR` no redirecionamento para `https://localhost:3017/admin/login` por causa
   de `upgrade-insecure-requests` em HTTP local). Corrigido com `prefetch={false}`.
2. **Link "Histórico de laudos" (home do app) com 18 px de altura** — alvo de toque abaixo do
   mínimo de 24 px (WCAG 2.5.8) e longe dos 44 px do projeto. Corrigido:
   `.home-section-link { min-height: 44px; white-space: nowrap; }`.
3. **Botão mostrar/ocultar senha (login/registro) 36×36** — abaixo de 44 px. Corrigido para
   44×44 (`right: 4px`) e `padding-right` do input ajustado para 52 px.
4. **Checkbox "Envio automático" em Configurações 20×20** — aumentado para 24×24 (mínimo AA) e
   rótulo com `min-height: 24px` e `cursor: pointer`.

## Erros encontrados (não corrigidos — ambiente/decisão do dono)

- **`GET /api/v1/modelos` → 500** na conta preview: `column "descricao" does not exist` em
  `modelos_visita` — o banco de preview está sem a migração que adiciona a coluna (o próprio
  histórico registra que o schema `preview` não recebeu todas as migrações e o login é DML-only).
  A tela `/modelos` mostra estado de erro com "Tentar novamente" em vez de quebrar. Precisa de
  migração no banco de preview (decisão do dono).
- **"Abrir admin" em HTTP local**: o `Location` do servidor é `http://localhost:3017/admin/login`,
  mas o CSP `upgrade-insecure-requests` faz o navegador tentar `https://localhost:3017` (SSL falha
  em servidor local HTTP). Em produção (HTTPS) não ocorre; o prefetch deixou de disparar com a
  correção acima.
- **"Nova visita" na folha "Mais" mede 42 px de altura** (2 px abaixo de 44) — observação menor.

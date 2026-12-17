# Homepage pública — remake "dossiê de campo"

**Data:** 2026-12-17  
**Status:** verificado localmente (aguardando revisão do dono; sem deploy)

## Arquivos e hashes (SHA-256)

| Arquivo | Hash |
|---|---|
| `src/components/HomeApresentativa.tsx` | `98D41257425DF78F39C8F62DC03E3AF50E352FC39618BF0DEFE07AC8CC5CCEA4` |
| `src/app/(publico)/apresentacao/apresentacao.css` | `AB9E4DAF6B9D6015DAA91351E70BD02BA72522FF177BE5CB7A97459286E70DC5` (inclui a correção do corte do gradiente do hero) |
| `src/app/(publico)/apresentacao/page.tsx` | `1920E2231B8BD12DD0A0CCB5D9C6E496977A7143DACCF1EE8E6A140CEC621E50` (alterado depois em `console-e-csp.md` e `og-image.md`; a home em si não mudou) |
| `tests/home-apresentativa.test.tsx` | `C99B4E3F1C8C587D7454F292AB7D6B4DC03F9A3B28E220F5E9B0207F8BDE0FB1` |
| `tests/home-mobile.test.ts` | `4E6669CA2DF44178F6BBE1B79D143BA6E7448CDE18A8BD9D97905B743A8BB886` |
| `tests/ui-mobile-tablet.test.tsx` | `3DD92EC3B194DAEFE4FE3C19223A313BD0DABA39C8EBEA431D07233FCC69ABC1` |
| `tests/icones-site.test.ts` | `67E0F90F7B69D4131C0B61357D8EF215619F59C10F378A545CDCF368DE93EC42` (ganhou o teste de og:image em `og-image.md`) |

Se qualquer hash acima mudar, revalidar os itens abaixo antes de confiar nesta nota.

## O que foi verificado

- **Testes direcionados** (`npx vitest run tests/home-apresentativa.test.tsx tests/home-mobile.test.ts tests/ui-mobile-tablet.test.tsx tests/icones-site.test.ts`): 4 arquivos / 26 testes passando, sem alterar testes existentes.
- **Build** (`npm run build`, 2026-12-17): concluído sem erros; rota `/apresentacao` como dinâmica (usa `headers()` para nonce), first load JS compartilhado 103 kB.
- **Servidor de produção local** (`next start -p 3017`): `/apresentacao` HTTP 200, sem erros de console no navegador (Playwright, build de produção).
- **Lighthouse (build de produção local, categoria mobile)**: acessibilidade **1,00**, boas práticas **1,00**, SEO **0,91** (falha `meta-description` por metadado streamado no `<body>` — problema global do Next em páginas dinâmicas, fora do escopo da home; registrado em `00-comandos-base.md`), performance **0,71** em máquina sob carga (LCP 1,5 s, CLS 0, TBT 2,39 s — investigar depois).
- **Responsividade** (Playwright, 320/360/390/430/768/820/1024/1440 × claro/escuro): `scrollWidth - clientWidth = 0`, nenhum elemento visível fora da viewport, cabeçalho sem sobreposição, navegação em 1 linha em todas as larguras, alvos de 44 px na nav/CTA/marca; altura da página: 5360 px (1440), 8759 px (390, −537 px ante o parcial), 9354 px (320).
- **Contraste** (pior caso calculado): claro — fg/bg 16,3; muted/bg 6,25; brand-strong/bg 6,53; on-deep/brand-mid 9,89; deep-muted/brand-mid 6,59; status "Disponível agora" 5,00. Escuro — fg/bg 17,9; muted/bg 9,36; brand-strong/bg 10,71; on-deep/brand-mid 13,74; deep-muted/brand-mid 7,20; status 7,14. O bug antigo do título de privacidade (`#1B1526` sobre `#4C1D95`, ≈1,6:1) foi corrigido (`.lp-main .lp-privacy-title { color: var(--on-deep) }`).
- **Movimento**: 0 elementos com `animation-iteration-count: infinite`; com `data-motion='reduzido'`, 0 animações ativas, assinatura em `stroke-dashoffset: 0` e barra da fila em `scaleX(1)`; `@media (prefers-reduced-motion: reduce)` cobre o caso sem JS.
- **FAQ**: abre ao clique (`details.open = true`, resposta visível) e o foco por teclado mostra outline `solid 2px` no `summary`.
- **Revisão independente**: eixos Standards e Spec sem bloqueadores. Corrigidos nos dois eixos: cores fixas `rgb()/rgba()` → tokens; alvos de 44 px no cabeçalho; `translate:none`/hover também em `[data-motion='reduzido']`; `line-height` no breakpoint ≤359; contraste da numeração de canto; texto da spec alinhado ao implementado.
- **Screenshots** (fora do repositório, pasta de trabalho do agente): `home-remake/final-prod-1440-top.png`, `home-remake/novo-1440-full.png`, `home-remake/novo-1440-dark-full.png`, `home-remake/novo-390-full.png`.

## Fora do escopo desta nota (próximas ideias)

- Metadados (`description`, `canonical`, `title`) no `<body>` em páginas dinâmicas para Chrome comum
  (streaming metadata do Next) — bots/scrapers já recebem no `<head>` (ver `seo-metadados.md`).
- Avisos de console em dev (`interest-cohort`, hidratação do `nonce`, `<style>` do Next DevTools) —
  **corrigidos** em `console-e-csp.md`.
- TBT/main-thread do Lighthouse local (investigar canvas global/JS compartilhado).

## Correção pós-revisão — corte do gradiente do hero (2026-12-17)

- **Problema relatado pelo dono:** fundo de gradiente "cortado aleatoriamente" na home.
  Reproduzido em 1440×900: os gradientes radiais ficavam no próprio `.lp-hero` (com
  `overflow: hidden`) e `.lp-aurora` tinha `overflow: hidden` com altura de 78% — o brilho era
  cortado em linha reta na borda inferior do hero contra o fundo liso da página; no celular a
  caixa da aurora terminava no meio do hero (y≈928 de 1412 px), podendo cortar o blob.
- **Correção (só CSS):** `.lp-hero` passa a ter fundo `var(--bg)`; os gradientes foram para
  `.lp-hero::before` com máscara que dissolve até transparente antes da borda inferior
  (`linear-gradient(to bottom, #000 0%, #000 52%, transparent 100%)`); `.lp-aurora` ganhou máscara
  equivalente (42% → 100%). Nenhuma marcação ou teste alterado.
- **Verificação:** Playwright (dev 3018 e depois build de produção 3017) em 1440×900 e 390×844,
  claro e escuro, rolando do topo ao início de Recursos: emenda some, transição suave para o fundo
  da página; sem overflow horizontal. Testes direcionados 4 arquivos / 27 testes passando; build OK.

# Remake da homepage pública - design

**Status:** aprovado - revisado por agente principal em 2026-12-17 (revisão independente Standards/Spec registrada em `.agent-council/2026-12-17-remake-home/`)

## Intenção e por quê

A homepage pública (`/apresentacao`, servida em `/` sem sessão) já cumpria o básico, mas tinha dois
problemas reais: (1) o conteúdo abaixo do hero ficava oculto por animação `animation-timeline: view()`
(`lp-rv`) até rolar — screenshot de página inteira e impressão saíam em branco; (2) o visual era um
template SaaS genérico (aurora, mockup flutuante, 7 animações infinitas), pouco ligado ao produto
(laudo de visita técnica de campo). O parcial anterior só acrescentou uma faixa de destaques
redundante e uma pílula na navegação — visualmente quase igual à produção.

O conselho de agentes (`.agent-council/2026-12-17-remake-home/decision.md`) escolheu a direção B
("dossiê de campo") com escopo enxuto, mantendo os contratos dos testes existentes.

## Direção

- **Tese:** a página se apresenta como um dossiê técnico de campo: ficha do laudo no topo, seções
  numeradas, rótulos monoespaçados, hairlines e tipografia display forte. O produto é uma ferramenta
  de rua; a página deve parecer um relatório bem organizado, não mais um site genérico.
- **Assinatura:** a ficha do laudo no hero (moldura escura com clipe, campos Cliente/Registro,
  fotos, assinatura que se desenha uma vez e fila de sincronização que preenche uma vez e para) ao
  lado de um H1 de três linhas bem quebradas.
- **Sistema:** fontes do projeto (Sora display + DM Sans corpo + monoespaçada do sistema para
  rótulos); `.lp-shell` 1160 px; raio de card 1rem e de painel 1.5rem; bordas de 1px com `--line`;
  cor só pelos tokens do tema (8 paletas, claro/escuro); `--brand`/`--brand-strong` para acento e
  `--brand-deep`/`--brand-mid` nos painéis profundos de Privacidade e CTA.
- **Anti-direção:** sem novos gradientes coloridos, sem scroll-reveal que esconde conteúdo, sem
  animações infinitas, sem faixa de destaques repetindo as provas do hero, sem imagem/fonte nova.

## O que muda

- **Cabeçalho:** mesmo cabeçalho sticky; navegação vira pílula no desktop/tablet e duas linhas
  compactas no celular; em ≤359 px a navegação reduz fonte/entrelinha para caber em uma linha.
- **Hero:** H1 `clamp(2.05rem, 4.75vw, 3.3rem)` com `text-wrap: balance` (3 linhas no desktop);
  parágrafo reescrito na voz do técnico ("Registre... anexe... colha..."); provas viram chips
  técnicos; ficha do laudo ganha clipe, campos "Cliente" e "Registro" e rótulos monoespaçados;
  etiquetas flutuantes ficam estáticas (e ocultas ≤899 px); botão "Criar conta grátis" (ação),
  "Entrar" (soft) e "Ver planos" (ghost) continuam.
- **Seções:** rótulos com número em classe própria (`.lp-eyebrow-num`, 01–05) — `.lp-step-index`
  continua `1..4`.
- **Recursos:** mesmo bento de 6 cards; numeração de canto (`.lp-card-num`, decorativa); card em
  destaque com preview do PDF preservado.
- **Como funciona:** no desktop vira duas colunas — cabeçalho fixo à esquerda e os 4 passos em
  trilho (número + ícone à esquerda do texto) à direita; no celular empilha.
- **Planos:** mesma estrutura, textos e preços do catálogo (`CATALOGO_PLANOS`), com ajustes visuais
  leves; "Disponível agora" e "Em breve" preservados.
- **Privacidade:** painel profundo em grade 2×2 com hairlines no lugar dos cartões internos e
  ícones em `--on-deep`; **corrige o contraste** do título: antes `.lp-main h3` (0,1,1) vencia
  `.lp-privacy-title` (0,1,0) e pintava `#1B1526` sobre roxo (≈1,6:1); agora
  `.lp-main .lp-privacy-title { color: var(--on-deep) }` (≈9,9:1 claro / 13,7:1 escuro).
- **Dúvidas:** lista em linhas com hairlines e marcador `+` à esquerda (recomendação de disclosure),
  mantendo `<details><summary><span>`; resposta alinhada ao texto da pergunta; abertura animada
  (respeita movimento reduzido; fallback instantâneo em navegador sem `::details-content`).
- **CTA final:** mesmo painel profundo com grade mascarada; botões e textos preservados.
- **Movimento:** zero `animation-iteration-count: infinite`. Só a assinatura (`lp-assinatura`) e a
  barra da fila (`lp-queuar`) animam uma vez e param. `[data-motion='reduzido']` desliga animações e
  transições; `@media (prefers-reduced-motion: reduce)` cobre o caso sem JavaScript.
- **Remoção:** faixa `.lp-trust` e constante `DESTAQUES` (redundantes com provas + Recursos e que
  custavam ~260 px de rolagem no celular); terceiro blob decorativo da aurora (`is-c`, deixava o
  topo mais carregado); `.lp-btn-glow` (o brilho era desativado por
  `.btn-primary::before { display: none !important }` global).

## O que não muda

- Rota `/apresentacao`, rewrite de `/`, metadata/JSON-LD/canonical da página.
- Textos honestos, termos proibidos pelo teste, links internos permitidos, âncoras das seções.
- Contratos de DOM e CSS testados: `.lp-card`=6, `.lp-step`=4, `.lp-step-index`=`1..4`,
  `.lp-plan`=4, `.lp-hero-visual[aria-hidden]`, `.lp-card-preview[aria-hidden]`, `.lp-proof-item`≥3,
  um `h1`; blocos `@media (max-width: 759px)`, `(min-width: 760px) and (max-width: 899px)`,
  `(max-width: 899px)` com `.lp-float`, `.lp-step-top::after { display: none }`,
  `@media (max-width: 479px)` com `.lp-hero-actions` em 2 colunas e `.lp-section` 2.6rem.
- Nenhum teste existente alterado.

## Acessibilidade

- Contraste medido (pior caso em texto visível): texto normal ≥5,0:1 no claro e ≥7,2:1 no escuro;
  títulos em painel profundo 9,9:1 (claro) / 13,7:1 (escuro); numeração de canto em `--muted`
  (6,8:1 claro / 8,8:1 escuro). O conteúdo da ficha do laudo é decorativo (`aria-hidden`).
- Foco visível em links, botões e `summary` (outline 2px; `summary` com `outline-offset: -2px`).
- Títulos sem saltos (h1 → h2 → h3); mockup e previews com `aria-hidden="true"`.
- Alvos: botões ≥44–50 px; links da nav, CTA "Entrar" e marca ≥44 px no cabeçalho (inclusive no
  celular); `summary` ≥56 px.
- Sem overflow horizontal em 320, 360, 390, 430, 768, 820, 1024 e 1440 nos temas claro e escuro.
- Movimento reduzido: sem animações/transições nem deslocamento no hover; estados finais visíveis.
  `[data-motion='reduzido']` cobre o site com JS; `prefers-reduced-motion` cobre o caso sem JS.

## Arquivos afetados

- `src/components/HomeApresentativa.tsx`
- `src/app/(publico)/apresentacao/apresentacao.css`
- Documentação/verificação: `docs/superpowers/specs/2026-12-17-remake-home-design.md`,
  `docs/superpowers/plans/2026-12-17-remake-home.md`, `docs/verificacoes/`.
- Fora do git: `.agent-council/2026-12-17-remake-home/`.

## Critérios de aceitação

- Testes direcionados e suíte completa passando; `npm run build` OK.
- Screenshots em 320/390/768/820/1024/1440 (claro/escuro) sem corte, sobreposição ou overflow.
- Contraste ≥4,5:1 em texto normal; zero animações infinitas; movimento reduzido funcional.
- Revisão independente (Standards + Spec) sem bloqueadores; aprovação do dono antes de deploy.

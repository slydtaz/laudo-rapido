# UI: restore visible gradients and motion across devices

## Diagnóstico inicial
`src/app/globals.css` já contém `ambient-drift`, `gradient-breathe`, `fade-up`, `pop-in` e `.reveal`. `src/app/layout.tsx` define `data-motion` antes da pintura; `ProvedorPreferencias` reaplica preferências. Há regras de `prefers-reduced-motion` que desligam animações ambientais sem relacionar explicitamente essa preferência à configuração do site. A existência das keyframes não prova que os elementos desejados estejam montados ou visíveis.

## Arquivos envolvidos
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/components/ProvedorPreferencias.tsx`
- páginas que usam `.reveal` e `.home-hero`

## Plano de validação
Separar movimento decorativo de movimento funcional, alinhar a preferência do SO com o toggle explícito, validar compositor/stacking em mobile e desktop, respeitar redução de movimento por acessibilidade e cobrir com testes visuais/reprodução em preview. Não usar vídeo como substituto de gradiente CSS.

## Estado
PR de trabalho em rascunho. Este documento registra o diagnóstico e o escopo antes da implementação; não representa correção já aplicada.

## Verificação de 30/11/2026 (resultado: nenhum defeito reproduzido)

O build de produção foi servido localmente (`next start`, porta 3010) e o `/login` foi medido no Chromium via CDP, com `animation: none` injetado para congelar o gradiente e comparação pixel a pixel pelo `sharp`.

- Gradiente ambiente presente: esconder `body::before` com `display:none` altera 393.930 bytes no desktop claro (delta máximo 28/255), 543.02 no 375 px, 156.682 no 768 px e 309.031 no desktop escuro (delta máximo 23/255). O gradiente existe e é sutil, não invisível.
- A troca de `z-index: -1` para `z-index: 0` em `body::before` produz **zero** diferença de pixels (0 bytes acima do limiar em claro, escuro e mobile). O motivo é que `body { isolation: isolate }` (já presente na `main`, vindo de #1) cria contexto de empilhamento: filho com `z-index` negativo pinta acima do fundo do próprio body, não atrás dele. A mudança era inerte.
- `body > * { position: relative; z-index: 1 }` só era necessário por causa do `z-index: 0`; ele amplia a superfície para qualquer filho direto do body (inclusive futuros `dialog`/portais) e foi removido junto com a mudança inerte.
- `.home-hero` também tem `isolation: isolate` e já possui `.home-hero > * { position: relative; z-index: 1 }`; o brilho do hero já era visível com o `z-index: -1` original.
- Sem overflow horizontal em 320 px (`scrollWidth = clientWidth = 320`); o gradiente tem `pointer-events: none` e o elemento no ponto (5,5) é o `main`; o toast continua `position: fixed` com `z-index: 50`.
- `prefers-reduced-motion: reduce` zera `animation-name` do `body::before`; `[data-motion='reduzido'] *::before` reduz a animação a 0,01 ms, então o toggle do site também é respeitado.

Conclusão: o CSS original da `main` já estava correto. Nenhuma alteração de código foi mantida nesta branch; resta apenas este registro. Recomendação: fechar a PR #13 sem merge, ou reabrir somente se o defeito for reproduzido em um dispositivo real com evidência (navegador, versão, tema e viewport).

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

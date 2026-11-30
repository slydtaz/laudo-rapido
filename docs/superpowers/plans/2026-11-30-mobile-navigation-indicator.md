# UI: align active navigation indicator on mobile

## Diagnóstico inicial
O item ativo é calculado em `src/components/NavegacaoApp.tsx` via `aria-current='page'`. Os estilos de navegação estão em `src/app/globals.css`; os links têm altura mínima, padding e radius, com regras responsivas próprias. A faixa desalinhada deve ser corrigida no indicador/contêiner responsivo, não alterando a lógica de rota.

## Arquivos envolvidos
- `src/components/NavegacaoApp.tsx`
- `src/app/globals.css`
- testes de navegação responsiva

## Plano
Investigar largura/altura real do link, alinhamento do pseudo-elemento indicador, scroll/overflow horizontal e mudanças de fonte/idioma. Corrigir com posicionamento relativo ao próprio link, sem deslocamento por texto ou escala de ícone.

## Estado
PR de trabalho em rascunho. Este documento registra o diagnóstico e o escopo antes da implementação; não representa correção já aplicada.

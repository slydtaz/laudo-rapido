# UI: fix components that ignore theme and language preferences

## Diagnóstico inicial
Tema/idioma são globais em `ProvedorPreferencias`, `preferencias.ts` e `useT()`. `useT()` faz fallback para PT-BR quando uma chave não existe no idioma ativo. Portanto elementos que permanecem em outro idioma podem ser textos hardcoded, chaves ausentes em `src/lib/i18n/dicionario.ts`, conteúdo dinâmico persistido em português ou componentes fora do provedor. Cores que não mudam provavelmente usam cores Tailwind fixas em vez dos tokens CSS.

## Arquivos envolvidos
- `src/components/ProvedorPreferencias.tsx`
- `src/lib/config/preferencias.ts`, `src/lib/i18n/useT.ts`, `src/lib/i18n/dicionario.ts`
- telas e componentes identificados na varredura por strings hardcoded e cores fixas
- `src/app/globals.css`

## Plano
Fazer inventário de todas as chaves por idioma, remover strings de interface hardcoded, traduzir labels/erros/estados vazios, trocar cores fixas por tokens semânticos e testar todos os idiomas e temas nas telas relevantes.

## Estado
PR de trabalho em rascunho. Este documento registra o diagnóstico e o escopo antes da implementação; não representa correção já aplicada.

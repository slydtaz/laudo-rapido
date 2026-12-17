# Otimização de bundles (2026-12-17)

**Status:** verificado localmente (sem deploy)

## Arquivos alterados/criados

| Arquivo | Hash SHA-256 |
|---|---|
| `src/app/(app)/page.tsx` | `F54E7CBA4FE90472BE1B3BFBFC49CDD2246BBA5AB69286CA7BD74F9B99F799C0` |
| `src/app/(app)/visitas/nova/page.tsx` | `0B2D457286CC2CD1E6509DE763779E92CA529EAC27F8F9C4FAFF735F4C61482D` |
| `src/lib/configuracao/modelo.ts` | `383E671ECAF75F63C66E8A7F2DED74BFAD5D2467A50FAEBBB88C5AFA903D06C5` |
| `src/lib/configuracao/validacao.ts` (novo) | `50420BD4BCEDA7E23ED7A62A264F18E70618335796734401163A81942609D64E` |
| `src/app/api/v1/configuracao/route.ts` | `3D3F2727192D6F6AE52372C97B2849453501C00FC9BD2976BF13424B02C5A626` |

## O que mudou

1. **Dexie/fila offline fora do JS inicial** — `src/app/(app)/page.tsx` e
   `src/app/(app)/visitas/nova/page.tsx` importavam `@/lib/offline/queue` estaticamente
   (Dexie = chunk `017c0a6b`, 97,7 kB crus / **30,8 kB gzip** em toda rota). Agora o módulo é
   importado dinamicamente dentro dos efeitos/ações que realmente usam IndexedDB (`atualizarEstado`,
   `sincronizar`, `enfileirarVisita` e o resumo da home). O chunk virou assíncrono: não está nos
   `<script>` iniciais e carrega sob demanda depois da primeira pintura.
2. **Zod fora do bundle do cliente** — `src/lib/configuracao/modelo.ts` tinha o esquema Zod
   (`configuracaoSchema`) junto de tipos/padrão usados pelo cliente; `/configuracoes` puxava o chunk
   `913` (89,3 kB crus / **25,2 kB gzip**). O esquema foi para
   `src/lib/configuracao/validacao.ts` (usado só pela rota de API) e `modelo.ts` ficou só com tipos,
   `IDS_PLANO_CONFIG` e `configuracaoPadrao()`. A rota `src/app/api/v1/configuracao/route.ts` passou
   a importar de `validacao`. Nenhum chunk do cliente contém mais `ZodError`.

## Resultados medidos (manifest do build, página isolada, gzip nível 9)

| Rota | Antes | Depois | Ganho |
|---|---|---|---|
| `/(app)/page` (home logada) | 153.220 B | 121.313 B | **−31.907 B (−20,8%)** |
| `/(app)/visitas/nova` | 159.673 B | 127.908 B | **−31.765 B (−19,9%)** |
| `/(app)/configuracoes` | 148.214 B | 122.714 B | **−25.500 B (−17,2%)** |
| `/(publico)/apresentacao` | 112.259 B | 112.262 B | estável |
| `/(publico)/login` | 123.618 B | 123.621 B | estável |
| `/(app)/planos` | 121.318 B | 121.321 B | estável |
| `/(publico)/documentos` | 128.358 B | 128.361 B | estável |

## Evidências de funcionamento (build de produção local, 390×844, conta preview)

- Home logada: "Seu resumo" carrega normalmente (sem estado de erro), chunk `017c0a6b` **não** está
  nos scripts iniciais e é requisitado sob demanda (`performance.getEntriesByType('resource')`).
- `/visitas/nova`: renderiza e carrega a fila sob demanda; os únicos erros de console são o
  `GET /api/v1/modelos` → 500 já conhecido do banco preview (coluna `descricao` ausente).
- `/configuracoes`: renderiza normalmente, sem chunk `913` inicial e sem `ZodError` em nenhum chunk
  do cliente.
- Testes: `resumo-home`, `ui-screens`, `configuracoes-planos`, `configuracao-dinamica`, `queue` —
  5 arquivos, 29 testes passando. `tsc --noEmit` sem erros nos arquivos alterados. `npm run build` OK.

## Observações (próximos alvos, não feitos)

- CSS global compilado (`globals.css` → `8cd16253…css`): 299,6 kB crus / **49,2 kB gzip** em todas
  as páginas; é o maior ativo compartilhado restante. Candidato a divisão por grupo de rotas/limpeza
  de regras mortas (~17,7 kB crus de regras sem classes referenciadas em `src`, a validar antes).
- Fontes locais (Sora 25,3 kB + DM Sans 36,9 kB) são descobertas via CSS; o Next não emitiu
  `<link rel="preload">` para elas neste layout dinâmico.
- `/api/v1/modelos` continua 500 no preview (migração pendente no banco de preview).

# Feature: attach technical files separately from photos

## Diagnóstico inicial
A captura em `src/app/(app)/visitas/nova/page.tsx` só modela fotos e assinatura (`RascunhoVisita`). A fila offline em `src/lib/offline/queue.ts` transporta fotos e assinatura por multipart. A API `src/app/api/v1/visitas/sync/route.ts` só aceita esses dois tipos de mídia. O banco tem tabelas `fotos` e `assinaturas`, mas não há entidade de anexos técnicos. O PDF `src/lib/pdf/laudo.tsx` só renderiza fotos e assinatura.

## Arquivos envolvidos
- `src/lib/offline/rascunho.ts`, `queue.ts`, `db.ts`
- `src/app/(app)/visitas/nova/page.tsx`
- `src/app/api/v1/visitas/sync/route.ts` e nova API de anexos
- `src/lib/db/schema.ts` + migration
- `src/lib/storage/client.ts`
- `src/lib/pdf/laudo.tsx`, `preparar-midia.ts`

## Escopo seguro
Criar seção separada para documentos técnicos. Não aceitar literalmente qualquer conteúdo sem limites: validar tamanho, assinatura real do formato, extensão/MIME, bloquear executáveis e formatos ativos perigosos, limitar quantidade e armazenar em bucket privado. Definir política para PDF/imagens técnicas/planilhas/CAD e como entram no PDF (anexos separados, não tentar incorporar todos os formatos no PDF). Preservar operação offline.

## Estado
PR de trabalho em rascunho. Este documento registra o diagnóstico e o escopo antes da implementação; não representa correção já aplicada.

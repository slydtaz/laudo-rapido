-- 0021_comentarios_idempotencia_por_visita.sql
-- A chave de idempotência passa a ser escopada ao laudo. Sem isso, o mesmo
-- clientId reenviado para outra visita devolvia o comentário do laudo anterior.

DROP INDEX IF EXISTS "comentarios_empresa_client_unique";

CREATE UNIQUE INDEX "comentarios_empresa_visita_client_unique"
	ON "comentarios" ("empresa_id", "visita_id", "client_id")
	WHERE "client_id" IS NOT NULL;

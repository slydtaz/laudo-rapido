-- 0020_comentarios_idempotencia.sql - chave de idempotência para comentários
-- criados localmente e sincronizados depois.

ALTER TABLE "comentarios" ADD COLUMN "client_id" text;
CREATE UNIQUE INDEX "comentarios_empresa_client_unique"
	ON "comentarios" ("empresa_id", "client_id")
	WHERE "client_id" IS NOT NULL;

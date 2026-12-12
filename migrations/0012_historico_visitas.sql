-- 0012_historico_visitas.sql - versões imutáveis do laudo para auditoria e reversão.
-- Cada edição/reversão grava um snapshot do estado anterior; o laudo entregue
-- não pode ser revertido pelo serviço.

CREATE TABLE "visitas_historico" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"visita_id" uuid NOT NULL REFERENCES "visitas"("id") ON DELETE CASCADE,
	"autor_id" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	"dados" jsonb NOT NULL,
	"status" "status_visita" NOT NULL,
	"pasta_id" uuid REFERENCES "pastas"("id") ON DELETE SET NULL,
	"criado_em" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX "visitas_historico_visita_idx"
	ON "visitas_historico" ("empresa_id", "visita_id", "criado_em");

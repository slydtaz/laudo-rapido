-- 0018_propostas.sql - mudanças pendentes de aprovação (pull request interno).
-- Quem não tem permissão de edição direta propõe; um gestor aprova ou rejeita.

CREATE TABLE "propostas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"tipo" text NOT NULL,
	"visita_id" uuid REFERENCES "visitas"("id") ON DELETE CASCADE,
	"pasta_id" uuid REFERENCES "pastas"("id") ON DELETE SET NULL,
	"autor_id" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	"dados" jsonb NOT NULL,
	"status" text NOT NULL DEFAULT 'pendente',
	"observacao" text,
	"motivo_rejeicao" text,
	"revisado_por" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	"revisado_em" timestamp,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	"atualizado_em" timestamp NOT NULL DEFAULT now(),
	CONSTRAINT "propostas_tipo_check" CHECK ("tipo" IN ('criar_laudo', 'editar_laudo')),
	CONSTRAINT "propostas_status_check" CHECK ("status" IN ('pendente', 'aprovada', 'rejeitada', 'cancelada'))
);

CREATE INDEX "propostas_empresa_status_idx" ON "propostas" ("empresa_id", "status");
CREATE INDEX "propostas_autor_idx" ON "propostas" ("empresa_id", "autor_id");
CREATE INDEX "propostas_visita_idx" ON "propostas" ("visita_id");

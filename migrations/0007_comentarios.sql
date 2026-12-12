-- 0007_comentarios.sql — interação entre pessoas no mesmo laudo/tenant.

CREATE TABLE "comentarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"visita_id" uuid NOT NULL REFERENCES "visitas"("id") ON DELETE CASCADE,
	"autor_id" uuid NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE,
	"corpo" text NOT NULL,
	"criado_em" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX "comentarios_visita_idx" ON "comentarios" ("empresa_id", "visita_id", "criado_em");

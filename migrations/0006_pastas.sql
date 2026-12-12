-- 0006_pastas.sql — organização de laudos em pastas e subpastas.
-- A profundidade máxima (4) é validada no serviço; o banco garante o vínculo
-- com o tenant e impede nomes duplicados no mesmo nível.

CREATE TABLE "pastas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"nome" text NOT NULL,
	"parent_id" uuid REFERENCES "pastas"("id") ON DELETE CASCADE,
	"escopo" text NOT NULL DEFAULT 'pessoal',
	"proprietario_id" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	"atualizado_em" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX "pastas_empresa_parent_idx" ON "pastas" ("empresa_id", "parent_id");
CREATE UNIQUE INDEX "pastas_empresa_parent_nome_unique"
	ON "pastas" ("empresa_id", (COALESCE("parent_id", '00000000-0000-0000-0000-000000000000'::uuid)), "nome");

ALTER TABLE "visitas"
	ADD COLUMN "pasta_id" uuid REFERENCES "pastas"("id") ON DELETE SET NULL,
	ADD COLUMN "escopo" text NOT NULL DEFAULT 'pessoal',
	ADD COLUMN "criado_por" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	ADD COLUMN "atualizado_em" timestamp DEFAULT now();

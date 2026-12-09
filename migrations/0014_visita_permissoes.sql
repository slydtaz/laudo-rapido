-- 0014_visita_permissoes.sql - concessões explícitas de leitura/edição por laudo.
-- O autor e proprietário/admin continuam com acesso implícito; esta tabela
-- permite colaboração por laudo sem abrir o tenant inteiro.

CREATE TABLE "visita_permissoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"visita_id" uuid NOT NULL REFERENCES "visitas"("id") ON DELETE CASCADE,
	"usuario_id" uuid NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE,
	"nivel" text NOT NULL DEFAULT 'leitura',
	"criado_por" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	"criado_em" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "visita_permissoes_visita_usuario_unique"
	ON "visita_permissoes" ("visita_id", "usuario_id");

CREATE INDEX "visita_permissoes_usuario_idx"
	ON "visita_permissoes" ("empresa_id", "usuario_id");

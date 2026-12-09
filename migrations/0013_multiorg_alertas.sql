-- 0013_multiorg_alertas.sql - vínculo N:N entre usuários e organizações.
-- `usuarios.empresa_id` continua como organização principal do cadastro;
-- o vínculo ativo da sessão passa a vir de `membros_organizacao`.

CREATE TABLE "membros_organizacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"usuario_id" uuid NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE,
	"papel" text NOT NULL DEFAULT 'colaborador',
	"prioridade" text NOT NULL DEFAULT 'media',
	"status_membro" text NOT NULL DEFAULT 'ativo',
	"criado_em" timestamp NOT NULL DEFAULT now()
);

INSERT INTO "membros_organizacao" (
	"empresa_id", "usuario_id", "papel", "prioridade", "status_membro", "criado_em"
)
SELECT "empresa_id", "id", "papel", "prioridade", "status_membro", COALESCE("criado_em", now())
FROM "usuarios"
ON CONFLICT DO NOTHING;

CREATE UNIQUE INDEX "membros_organizacao_empresa_usuario_unique"
	ON "membros_organizacao" ("empresa_id", "usuario_id");

CREATE INDEX "membros_organizacao_usuario_idx"
	ON "membros_organizacao" ("usuario_id");

ALTER TABLE "empresas" ADD COLUMN IF NOT EXISTS "email_alertas" text;

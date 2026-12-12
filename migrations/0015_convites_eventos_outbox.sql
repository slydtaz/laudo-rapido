-- 0015_convites_eventos_outbox.sql - convites, trilha de atividade e e-mails.
-- O token do convite é persistido apenas como hash SHA-256; o valor bruto
-- aparece uma única vez na resposta de criação.

CREATE TABLE "convites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"email" text,
	"papel" text NOT NULL DEFAULT 'colaborador',
	"canal" text NOT NULL DEFAULT 'email',
	"token_hash" text NOT NULL,
	"codigo_hash" text,
	"mensagem" text,
	"status" text NOT NULL DEFAULT 'pendente',
	"criado_por" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	"expira_em" timestamp NOT NULL,
	"aceito_em" timestamp,
	"aceito_por" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX "convites_token_hash_unique" ON "convites" ("token_hash");
CREATE UNIQUE INDEX "convites_codigo_hash_unique" ON "convites" ("codigo_hash");
CREATE INDEX "convites_empresa_status_idx" ON "convites" ("empresa_id", "status");
CREATE INDEX "convites_email_idx" ON "convites" (lower("email"));

CREATE TABLE "eventos_organizacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"tipo" text NOT NULL,
	"ator_id" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	"entidade_id" uuid,
	"titulo" text NOT NULL,
	"detalhe" text,
	"metadata" jsonb,
	"criado_em" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX "eventos_organizacao_empresa_criado_idx"
	ON "eventos_organizacao" ("empresa_id", "criado_em" DESC);

CREATE TABLE "emails_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid REFERENCES "empresas"("id") ON DELETE CASCADE,
	"destinatario" text NOT NULL,
	"assunto" text NOT NULL,
	"corpo" text NOT NULL,
	"tipo" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pendente',
	"tentativas" integer NOT NULL DEFAULT 0,
	"ultimo_erro" text,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	"enviado_em" timestamp
);

CREATE INDEX "emails_outbox_status_criado_idx"
	ON "emails_outbox" ("status", "criado_em");
CREATE INDEX "emails_outbox_empresa_idx" ON "emails_outbox" ("empresa_id");

-- 0023_admin_relatos.sql - store do painel admin e relatos de feedback em Postgres.
-- Substitui os arquivos JSON locais (.data/admin) que não persistem em serverless.

CREATE TABLE IF NOT EXISTS "admin_eventos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" text NOT NULL,
	"categoria" text NOT NULL,
	"severidade" text NOT NULL,
	"ip_hash" text NOT NULL,
	"ip_mascara" text NOT NULL,
	"detalhe" text NOT NULL,
	"criado_em" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "admin_eventos_criado_idx" ON "admin_eventos" ("criado_em");
CREATE INDEX IF NOT EXISTS "admin_eventos_tipo_criado_idx" ON "admin_eventos" ("tipo", "criado_em");
CREATE INDEX IF NOT EXISTS "admin_eventos_ip_criado_idx" ON "admin_eventos" ("ip_hash", "criado_em");

CREATE TABLE IF NOT EXISTS "admin_bloqueios" (
	"ip_hash" text PRIMARY KEY NOT NULL,
	"ip_mascara" text NOT NULL,
	"motivo" text NOT NULL,
	"criado_em" timestamptz NOT NULL DEFAULT now(),
	"expira_em" timestamptz,
	"criado_por" text NOT NULL
);

CREATE TABLE IF NOT EXISTS "admin_revogados" (
	"jti" text PRIMARY KEY NOT NULL,
	"expira_em" timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS "admin_revogados_expira_idx" ON "admin_revogados" ("expira_em");

CREATE TABLE IF NOT EXISTS "admin_tentativas" (
	"ip_hash" text PRIMARY KEY NOT NULL,
	"contagem" integer NOT NULL DEFAULT 0,
	"expira_em" timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS "relatos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"categoria" text NOT NULL,
	"status" text NOT NULL DEFAULT 'novo',
	"titulo" text NOT NULL,
	"descricao" text NOT NULL,
	"pagina" text NOT NULL,
	"contato" text,
	"autor_email" text,
	"empresa_id" uuid,
	"user_agent" text NOT NULL,
	"criado_em" timestamptz NOT NULL DEFAULT now(),
	"email_status" text NOT NULL DEFAULT 'pendente',
	"email_erro" text,
	CONSTRAINT "relatos_categoria_check" CHECK ("categoria" IN ('erro', 'melhoria', 'reclamacao', 'outro')),
	CONSTRAINT "relatos_status_check" CHECK ("status" IN ('novo', 'em-analise', 'resolvido', 'arquivado')),
	CONSTRAINT "relatos_email_status_check" CHECK ("email_status" IN ('enviado', 'pendente', 'falhou', 'nao-configurado'))
);

CREATE INDEX IF NOT EXISTS "relatos_criado_idx" ON "relatos" ("criado_em");
CREATE INDEX IF NOT EXISTS "relatos_status_criado_idx" ON "relatos" ("status", "criado_em");

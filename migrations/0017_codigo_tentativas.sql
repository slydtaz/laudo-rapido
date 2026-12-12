-- 0017_codigo_tentativas.sql - expiração curta e limite de tentativas do código.
-- O link opaco mantém a validade longa; o código de 6 dígitos vale 15 minutos
-- e é invalidado após 5 tentativas erradas.

ALTER TABLE "tokens_auth" ADD COLUMN IF NOT EXISTS "codigo_expira_em" timestamp;
ALTER TABLE "tokens_auth" ADD COLUMN IF NOT EXISTS "tentativas_codigo" integer NOT NULL DEFAULT 0;

UPDATE "tokens_auth"
SET "codigo_expira_em" = LEAST(
	"expira_em",
	COALESCE("criado_em", now()) + interval '15 minutes'
)
WHERE "codigo_expira_em" IS NULL;

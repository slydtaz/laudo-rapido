-- 0016_codigo_verificacao.sql - código de 6 dígitos ao lado do link opaco.
-- O código também é persistido apenas como hash; o valor bruto só aparece no
-- e-mail e na resposta de demonstração.

ALTER TABLE "tokens_auth" ADD COLUMN IF NOT EXISTS "codigo_hash" text;

CREATE INDEX IF NOT EXISTS "tokens_auth_codigo_hash_idx"
	ON "tokens_auth" ("codigo_hash");

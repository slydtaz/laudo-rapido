-- 0006_two_factor_auth.sql
-- Segredos TOTP são criptografados pela aplicação com AES-256-GCM.
-- Códigos de recuperação e desafios são armazenados apenas como hashes.

ALTER TABLE "usuarios" ADD COLUMN "totp_segredo_enc" text;
ALTER TABLE "usuarios" ADD COLUMN "totp_pendente_enc" text;
ALTER TABLE "usuarios" ADD COLUMN "totp_pendente_expira_em" timestamp;
ALTER TABLE "usuarios" ADD COLUMN "totp_ativado_em" timestamp;
ALTER TABLE "usuarios" ADD COLUMN "totp_ultimo_contador" integer;

CREATE TABLE "desafios_2fa" (
  "id" text PRIMARY KEY NOT NULL,
  "usuario_id" uuid NOT NULL REFERENCES "usuarios" ("id") ON DELETE CASCADE,
  "expira_em" timestamp NOT NULL,
  "tentativas" integer NOT NULL DEFAULT 0,
  "usado_em" timestamp,
  "criado_em" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX "desafios_2fa_usuario_idx" ON "desafios_2fa" ("usuario_id");
CREATE INDEX "desafios_2fa_expira_idx" ON "desafios_2fa" ("expira_em");

CREATE TABLE "codigos_recuperacao" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "usuario_id" uuid NOT NULL REFERENCES "usuarios" ("id") ON DELETE CASCADE,
  "hash" text NOT NULL,
  "usado_em" timestamp,
  "criado_em" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "codigos_recuperacao_usuario_hash_unique"
  ON "codigos_recuperacao" ("usuario_id", "hash");
CREATE INDEX "codigos_recuperacao_usuario_idx" ON "codigos_recuperacao" ("usuario_id");

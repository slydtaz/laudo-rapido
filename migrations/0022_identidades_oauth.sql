-- 0022_identidades_oauth.sql
-- Identidades OAuth de usuários comuns (GitHub). Mantém Google em usuarios.google_sub
-- e evita misturar providers na mesma coluna.

CREATE TABLE IF NOT EXISTS "identidades_oauth" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "usuario_id" uuid NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE,
  "provedor" text NOT NULL,
  "sub" text NOT NULL,
  "login" text,
  "email" text,
  "criado_em" timestamptz DEFAULT now(),
  CONSTRAINT "identidades_oauth_provedor_sub_unique" UNIQUE ("provedor", "sub"),
  CONSTRAINT "identidades_oauth_usuario_provedor_unique" UNIQUE ("usuario_id", "provedor")
);

CREATE INDEX IF NOT EXISTS "identidades_oauth_email_idx"
  ON "identidades_oauth" (lower("email"));

-- 0010_pastas_privadas.sql - pastas pessoais privadas por usuário.
-- O índice antigo não incluía o proprietário e impedia duas pessoas de terem
-- uma pasta pessoal com o mesmo nome no mesmo nível. Pastas pessoais legadas
-- sem dono são atribuídas ao membro mais antigo da empresa.

UPDATE "pastas" AS p
SET "proprietario_id" = (
  SELECT u."id"
  FROM "usuarios" AS u
  WHERE u."empresa_id" = p."empresa_id"
  ORDER BY u."criado_em" NULLS FIRST, u."id"
  LIMIT 1
)
WHERE p."escopo" = 'pessoal' AND p."proprietario_id" IS NULL;

DROP INDEX IF EXISTS "pastas_empresa_parent_nome_unique";

CREATE UNIQUE INDEX "pastas_empresa_parent_nome_owner_unique"
  ON "pastas" (
    "empresa_id",
    (COALESCE("parent_id", '00000000-0000-0000-0000-000000000000'::uuid)),
    "nome",
    (COALESCE("proprietario_id", '00000000-0000-0000-0000-000000000000'::uuid))
  );

ALTER TABLE "pastas"
  ADD CONSTRAINT "pastas_escopo_check"
  CHECK ("escopo" IN ('pessoal', 'equipe'));

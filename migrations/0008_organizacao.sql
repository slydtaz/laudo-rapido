-- 0008_organizacao.sql — papéis, prioridade e status dos membros do workspace.

ALTER TABLE "usuarios"
	ADD COLUMN IF NOT EXISTS "papel" text NOT NULL DEFAULT 'membro',
	ADD COLUMN IF NOT EXISTS "prioridade" text NOT NULL DEFAULT 'media',
	ADD COLUMN IF NOT EXISTS "status_membro" text NOT NULL DEFAULT 'ativo';

-- O membro mais antigo de cada empresa vira proprietário; os demais ficam como membros.
UPDATE "usuarios" AS u
SET "papel" = 'proprietario'
WHERE u."id" IN (
	SELECT DISTINCT ON ("empresa_id") "id"
	FROM "usuarios"
	ORDER BY "empresa_id", "criado_em" NULLS FIRST, "id"
);

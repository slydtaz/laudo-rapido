-- 0009_papeis_canonicos.sql - papéis canônicos e conta inicial como proprietário.
-- O papel 'membro' era um default legado incompatível com o RBAC da aplicação.
-- Novas contas entram como colaboradoras; o criador da empresa é promovido no
-- fluxo de cadastro (aplicação). O primeiro usuário existente já foi tratado na 0008.

ALTER TABLE "usuarios" ALTER COLUMN "papel" SET DEFAULT 'colaborador';

UPDATE "usuarios" SET "papel" = 'colaborador' WHERE "papel" = 'membro';

ALTER TABLE "usuarios"
  ADD CONSTRAINT "usuarios_papel_check"
  CHECK ("papel" IN ('proprietario', 'admin', 'colaborador', 'leitor'));

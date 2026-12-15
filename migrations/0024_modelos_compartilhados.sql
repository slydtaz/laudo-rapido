-- 0024_modelos_compartilhados.sql - autoria, edição, link público e exclusão de modelos.
-- Laudos já emitidos mantêm o snapshot dos campos; ao excluir um modelo a
-- referência em visitas vira NULL (ON DELETE SET NULL).

ALTER TABLE "modelos_visita" ADD COLUMN IF NOT EXISTS "token_compartilhamento" text;
ALTER TABLE "modelos_visita" ADD COLUMN IF NOT EXISTS "criado_por" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL;
ALTER TABLE "modelos_visita" ADD COLUMN IF NOT EXISTS "criado_em" timestamp DEFAULT now();
ALTER TABLE "modelos_visita" ADD COLUMN IF NOT EXISTS "atualizado_em" timestamp DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS "modelos_visita_token_compartilhamento_unique"
  ON "modelos_visita" ("token_compartilhamento");

ALTER TABLE "visitas" DROP CONSTRAINT IF EXISTS "visitas_modelo_id_modelos_visita_id_fk";
ALTER TABLE "visitas"
  ADD CONSTRAINT "visitas_modelo_id_modelos_visita_id_fk"
  FOREIGN KEY ("modelo_id") REFERENCES "modelos_visita"("id")
  ON DELETE SET NULL ON UPDATE NO ACTION;

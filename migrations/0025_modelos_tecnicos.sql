-- 0025_modelos_tecnicos.sql - metadados do construtor de modelos.
-- Campos avançados (tipos, opções, validações e dicas) ficam no JSONB "campos".

ALTER TABLE "modelos_visita" ADD COLUMN IF NOT EXISTS "descricao" text;
ALTER TABLE "modelos_visita" ADD COLUMN IF NOT EXISTS "categoria" text NOT NULL DEFAULT 'Personalizado';

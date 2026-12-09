-- 0011_avatares.sql - foto de perfil e logo da organização.
-- Imagens pequenas são normalizadas no servidor e persistidas como data URL
-- WebP; não dependem do bucket de mídia de laudos.

ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "avatar_url" text;
ALTER TABLE "empresas" ADD COLUMN IF NOT EXISTS "logo_url" text;

-- 0026_indices_performance.sql - índices para consultas frequentes do app.
-- FKs no Postgres não criam índice automático; estas colunas são filtradas
-- em listagens, permissões, sessões e geração de PDF.

CREATE INDEX IF NOT EXISTS "fotos_visita_id_idx" ON "fotos" ("visita_id");
CREATE INDEX IF NOT EXISTS "visitas_empresa_criado_por_idx" ON "visitas" ("empresa_id", "criado_por");
CREATE INDEX IF NOT EXISTS "visitas_criado_por_idx" ON "visitas" ("criado_por");
CREATE INDEX IF NOT EXISTS "modelos_visita_empresa_id_idx" ON "modelos_visita" ("empresa_id");
CREATE INDEX IF NOT EXISTS "sessoes_usuario_id_idx" ON "sessoes" ("usuario_id");
CREATE INDEX IF NOT EXISTS "tokens_auth_usuario_tipo_idx" ON "tokens_auth" ("usuario_id", "tipo");

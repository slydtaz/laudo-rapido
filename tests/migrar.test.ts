import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import {
  aplicarMigracoes,
  listarArquivosMigracao,
  TABELA_CONTROLE_MIGRACOES,
} from '../src/lib/db/migrar'

function linhas(resultado: unknown): Array<Record<string, unknown>> {
  const possivel = resultado as { rows?: Array<Record<string, unknown>> }
  return Array.isArray(possivel?.rows) ? possivel.rows : (resultado as Array<Record<string, unknown>>)
}

describe('runner de migrações', () => {
  it('aplica migrações em ordem e é idempotente na segunda execução', async () => {
    const pglite = new PGlite()
    const banco = drizzle(pglite)

    const arquivos = await listarArquivosMigracao()
    expect(arquivos).toEqual([
      '0001_init.sql',
      '0002_sessoes.sql',
      '0003_auth.sql',
      '0004_tentativas_login.sql',
      '0005_configuracao_app.sql',
      '0006_pastas.sql',
      '0007_comentarios.sql',
      '0008_organizacao.sql',
      '0009_papeis_canonicos.sql',
      '0010_pastas_privadas.sql',
      '0011_avatares.sql',
      '0012_historico_visitas.sql',
      '0013_multiorg_alertas.sql',
      '0014_visita_permissoes.sql',
      '0015_convites_eventos_outbox.sql',
      '0016_codigo_verificacao.sql',
      '0017_codigo_tentativas.sql',
      '0018_propostas.sql',
      '0019_saas_planos_anuncios.sql',
      '0020_comentarios_idempotencia.sql',
      '0021_comentarios_idempotencia_por_visita.sql',
      '0022_identidades_oauth.sql',
      '0023_admin_relatos.sql',
      '0024_modelos_compartilhados.sql',
      '0025_modelos_tecnicos.sql',
      '0026_indices_performance.sql',
      '0027_billing_asaas.sql',
    ])

    const executarSql = (comando: string) => pglite.exec(comando)
    await aplicarMigracoes(banco, executarSql)
    await aplicarMigracoes(banco, executarSql)

    const tabelas = linhas(
      await banco.execute(
        sql.raw("SELECT tablename FROM pg_tables WHERE schemaname = 'public'"),
      ),
    ).map((linha) => linha.tablename)
    expect(tabelas).toEqual(
      expect.arrayContaining([
        'empresas',
        'usuarios',
        'visitas',
        'fotos',
        'assinaturas',
        'sessoes',
        'tokens_auth',
        'tentativas_login',
        'pastas',
        'comentarios',
        'admin_eventos',
        'admin_bloqueios',
        'admin_revogados',
        'admin_tentativas',
        'relatos',
        TABELA_CONTROLE_MIGRACOES,
      ]),
    )

    const registradas = linhas(
      await banco.execute(
        sql.raw(`SELECT nome FROM "${TABELA_CONTROLE_MIGRACOES}" ORDER BY nome`),
      ),
    ).map((linha) => linha.nome)
    expect(registradas).toEqual(arquivos)
  })
})

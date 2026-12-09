import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import { sql } from 'drizzle-orm'

import type { Banco } from './client'

export const DIRETORIO_MIGRACOES = path.join(process.cwd(), 'migrations')
export const TABELA_CONTROLE_MIGRACOES = 'migracoes_aplicadas'

/** Executa SQL de migração versionada. Nunca passe entrada de requisição a esta função. PGlite usa `exec()` para multi-statements; postgres-js usa `execute()`. */
type ExecutorSql = (comando: string) => Promise<unknown>

export async function listarArquivosMigracao(): Promise<string[]> {
  const entradas = await readdir(DIRETORIO_MIGRACOES, { withFileTypes: true })
  return entradas
    // Symlinks não são migrações: somente arquivos regulares versionados são aceitos.
    .filter((entrada) => entrada.isFile() && entrada.name.endsWith('.sql'))
    .map((entrada) => entrada.name)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
}

async function migracaoAplicada(banco: Banco, nome: string): Promise<boolean> {
  const resultado = await banco.execute(sql`
    SELECT 1 AS ok
    FROM ${sql.identifier(TABELA_CONTROLE_MIGRACOES)}
    WHERE ${sql.identifier('nome')} = ${nome}
    LIMIT 1
  `)
  const linhas = (resultado as { rows?: unknown[] }).rows ?? (resultado as unknown[])
  return Array.isArray(linhas) && linhas.length > 0
}

/**
 * Só tenta criar a tabela de controle quando ela realmente não existe.
 * `CREATE TABLE IF NOT EXISTS` ainda exige privilégio CREATE no schema mesmo
 * quando a tabela já está lá; o preview usa um login com DML apenas.
 */
async function garantirTabelaControle(
  banco: Banco,
  executarSql: ExecutorSql,
): Promise<void> {
  const resultado = await banco.execute(
    sql`SELECT to_regclass(${TABELA_CONTROLE_MIGRACOES}) AS tabela`,
  )
  const linhas =
    ((resultado as { rows?: Array<{ tabela?: string | null }> }).rows ??
      (resultado as Array<{ tabela?: string | null }>)) || []
  if (linhas[0]?.tabela) return

  await executarSql(
    `CREATE TABLE IF NOT EXISTS "${TABELA_CONTROLE_MIGRACOES}" ("nome" text PRIMARY KEY NOT NULL, "aplicado_em" timestamp NOT NULL DEFAULT now())`,
  )
}

/**
 * Aplica as migrações SQL escritas à mão em `migrations/*.sql`, em ordem
 * numérica, usando a tabela de controle `migracoes_aplicadas` para idempotência.
 * Não modifica os arquivos de migração existentes.
 *
 * Cada arquivo e o registro na tabela de controle rodam na mesma transação:
 * se o processo cair no meio, o DDL é revertido e a próxima execução repete o
 * arquivo inteiro, em vez de deixar metade aplicada e metade não registrada.
 *
 * `executarSql` é o seam para drivers que não aceitam múltiplos comandos por
 * prepared statement (PGlite): o chamador passa `pglite.exec`. O padrão usa o
 * `db` de produção (postgres-js), que aceita o arquivo inteiro via `execute`.
 */
export async function aplicarMigracoes(
  banco: Banco,
  // `sql.raw` é necessário para executar múltiplos statements de arquivos SQL confiáveis.
  // O único chamador interno entrega os conteúdos lidos de migrations/*.sql, nunca input externo.
  executarSql: ExecutorSql = (comando) => banco.execute(sql.raw(comando)),
): Promise<void> {
  await garantirTabelaControle(banco, executarSql)
  const arquivos = await listarArquivosMigracao()

  for (const arquivo of arquivos) {
    if (await migracaoAplicada(banco, arquivo)) {
      continue
    }
    const conteudo = await readFile(
      path.join(DIRETORIO_MIGRACOES, arquivo),
      'utf8',
    )
    const nome = arquivo.replace(/'/g, "''")
    const registro = `INSERT INTO "${TABELA_CONTROLE_MIGRACOES}" ("nome") VALUES ('${nome}') ON CONFLICT ("nome") DO NOTHING`
    await executarSql(`BEGIN;\n${conteudo}\n${registro};\nCOMMIT;`)
  }
}

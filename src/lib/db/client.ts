import { PGlite } from '@electric-sql/pglite'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite'
import {
  drizzle as drizzlePostgres,
  type PostgresJsDatabase,
} from 'drizzle-orm/postgres-js'
import postgres from 'postgres'

import { aplicarMigracoes } from './migrar'
import * as schema from './schema'

/**
 * Supertype comum a PGlite e a postgres-js: expõe apenas a API pública do
 * Drizzle (insert/select/update/delete/transaction), jamais detalhes de um
 * driver específico. É o tipo de `db`, do banco ativo e do seam de injeção.
 */
export type Banco = PgDatabase<PgQueryResultHKT, typeof schema>
export type BancoProducao = PostgresJsDatabase<typeof schema>
export type BancoTeste = PgliteDatabase<typeof schema>

/** Slot de injeção (testes). Nunca guarda o cliente de produção. */
let bancoAtivo: Banco | undefined

/** Cache do cliente de produção: um único pool de conexões por processo. */
let bancoProducao: BancoProducao | undefined

/**
 * Opções do pool. Em preview, `PREVIEW_DB_SCHEMA` isola as tabelas num schema
 * próprio; a produção não define essa variável e continua no `public`.
 */
export function opcoesBanco(env: NodeJS.ProcessEnv = process.env) {
  const schemaPreview = env.PREVIEW_DB_SCHEMA?.trim()
  if (!schemaPreview) {
    return { prepare: false }
  }
  if (!/^[a-z_][a-z0-9_]*$/.test(schemaPreview)) {
    throw new Error('PREVIEW_DB_SCHEMA inválido: use apenas letras minúsculas, números e _.')
  }
  return {
    prepare: false,
    connection: { options: `-c search_path=${schemaPreview},public` },
  }
}

function bancoDeProducao(): BancoProducao {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error('DATABASE_URL não configurada: defina a variável de ambiente para acessar o banco.')
  }
  return drizzlePostgres(postgres(url, opcoesBanco()), { schema })
}

function bancoAtual(): Banco {
  if (bancoAtivo) {
    return bancoAtivo
  }
  bancoProducao ??= bancoDeProducao()
  return bancoProducao
}

/**
 * Cliente Drizzle da aplicação. A conexão é criada na primeira consulta, para
 * que o build do Next não exija `DATABASE_URL` apenas para importar o módulo.
 */
export const db: Banco = new Proxy({} as Banco, {
  get(_alvo, propriedade) {
    const banco = bancoAtual()
    const valor = Reflect.get(banco, propriedade)
    return typeof valor === 'function' ? valor.bind(banco) : valor
  },
})

/**
 * Seam explícito de injeção de banco. `criarBancoTeste()` não tem efeitos
 * colaterais: quem quiser que os serviços (que importam `db`) usem o banco de
 * teste precisa declarar isso aqui.
 *
 * Uso previsto nas Tasks 4/5:
 *
 * ```ts
 * const banco = await criarBancoTeste()
 * setBancoAtivo(banco)
 * afterEach(() => setBancoAtivo(undefined)) // volta ao banco de produção
 * ```
 */
export function setBancoAtivo(banco: Banco | undefined): void {
  bancoAtivo = banco
}

/**
 * Executa `fn` com `banco` como banco ativo (via `db`) e restaura o banco
 * anterior ao final, inclusive se `fn` lançar.
 */
export async function withBanco<T>(
  banco: Banco,
  fn: (db: Banco) => Promise<T>,
): Promise<T> {
  const anterior = bancoAtivo
  bancoAtivo = banco
  try {
    return await fn(db)
  } finally {
    bancoAtivo = anterior
  }
}

/**
 * Cria um banco Postgres em memória (PGlite) com todas as migrações aplicadas
 * em ordem numérica. Não altera o banco ativo — use `setBancoAtivo()` ou
 * `withBanco()` quando um serviço precisar enxergar este banco.
 */
export async function criarBancoTeste(): Promise<BancoTeste> {
  const pglite = new PGlite()
  const banco = drizzlePglite(pglite, { schema })
  await aplicarMigracoes(banco, (comando) => pglite.exec(comando))
  return banco
}

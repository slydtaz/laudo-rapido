import postgres from 'postgres'

import { db } from '../src/lib/db/client'
import { aplicarMigracoes } from '../src/lib/db/migrar'

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL não configurada para aplicar migrações.')

  // Uma conexão dedicada com max: 1 aceita o arquivo inteiro (BEGIN...COMMIT)
  // sem o guard-rail UNSAFE_TRANSACTION do pool normal.
  const cliente = postgres(url, { prepare: false, max: 1 })
  try {
    await aplicarMigracoes(db, (comando) => cliente.unsafe(comando))
    console.log('Migrações aplicadas com sucesso.')
  } finally {
    await cliente.end()
  }
}

main()
  .then(() => process.exit(0))
  .catch((erro) => {
    console.error('Falha ao aplicar migrações:', erro)
    process.exit(1)
  })

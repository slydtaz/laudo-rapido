import { timingSafeEqual } from 'node:crypto'

import postgres from 'postgres'

import { db } from '@/lib/db/client'
import { aplicarMigracoes } from '@/lib/db/migrar'

/**
 * Aplica as migrações SQL versionadas no banco de produção.
 * Protegido por CRON_SECRET (Authorization: Bearer). Sem segredo configurado
 * falha fechado. Usa a conexão direta (não-pooling) quando disponível, pois
 * DDL e transações multi-statement precisam de sessão dedicada.
 */
function autorizado(req: Request): boolean {
  const segredo = process.env.CRON_SECRET?.trim()
  if (!segredo) return false
  const recebido = Buffer.from(req.headers.get('authorization') ?? '')
  const esperado = Buffer.from(`Bearer ${segredo}`)
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado)
}

async function executar(req: Request): Promise<Response> {
  if (!autorizado(req)) {
    return Response.json({ erro: 'Não autorizado.' }, { status: 401 })
  }

  const url =
    process.env.MIGRATION_DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL_NON_POOLING?.trim() ||
    process.env.DATABASE_URL?.trim()
  if (!url) {
    return Response.json({ erro: 'Banco não configurado.' }, { status: 503 })
  }

  const cliente = postgres(url, { prepare: false, max: 1 })
  try {
    await aplicarMigracoes(db, (comando) => cliente.unsafe(comando))
    const ultimas = await cliente<Array<{ nome: string }>>`
      select nome from migracoes_aplicadas order by nome desc limit 3
    `
    return Response.json({
      ok: true,
      ultimas: ultimas.map((linha) => linha.nome),
    })
  } catch (erro) {
    console.error('Falha ao aplicar migrações:', erro)
    return Response.json({ ok: false, erro: 'Falha ao aplicar migrações.' }, { status: 500 })
  } finally {
    await cliente.end({ timeout: 5 }).catch(() => undefined)
  }
}

export async function GET(req: Request) {
  return executar(req)
}

export async function POST(req: Request) {
  return executar(req)
}

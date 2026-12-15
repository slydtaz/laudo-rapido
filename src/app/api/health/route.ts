import { sql } from 'drizzle-orm'

import { ipAdmin } from '@/lib/admin/ip'
import { registrarEventoAdmin } from '@/lib/admin/store'
import { db } from '@/lib/db/client'

type EstadoBanco = 'up' | 'down'

let cache: { em: number; estado: EstadoBanco } | null = null

function comTimeout<T>(promessa: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promessa.then(
      (valor) => {
        clearTimeout(timer)
        resolve(valor)
      },
      (erro) => {
        clearTimeout(timer)
        reject(erro)
      },
    )
  })
}

/**
 * Health check usado pelo banner global. O status HTTP continua 200 para que
 * o cliente consiga ler `db: 'down'`; o banco tem um timeout curto para não
 * pendurar a página quando estiver fora.
 */
export async function GET(req: Request) {
  const agora = Date.now()
  if (cache && agora - cache.em < 3000) {
    return Response.json(
      { status: 'ok', db: cache.estado, cached: true },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  let estado: EstadoBanco = 'down'
  try {
    await comTimeout(db.execute(sql`select 1`), 2500)
    estado = 'up'
  } catch {
    estado = 'down'
  }

  cache = { em: agora, estado }
  if (estado === 'down') {
    await registrarEventoAdmin(
      {
        tipo: 'db-falha',
        categoria: 'acesso-db',
        severidade: 'alto',
        ip: ipAdmin(req),
        detalhe: 'health check do banco falhou',
      },
      300,
    )
  }
  return Response.json(
    {
      status: 'ok',
      db: estado,
      checkedAt: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

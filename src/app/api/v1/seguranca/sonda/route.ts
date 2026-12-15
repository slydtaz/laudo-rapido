import { NextResponse } from 'next/server'

import { ipAdmin } from '@/lib/admin/ip'
import { registrarEventoAdmin } from '@/lib/admin/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PADRAO_SONDA =
  /(?:^|\/)(?:\.env(?:\.[^/]*)?|\.git|\.aws|\.ssh|secrets?|credentials|wp-admin|phpmyadmin|adminer|docker-compose\.ya?ml|backup|dump|db|sql|postgres|mysql|pgadmin|api\/v1\/(?:db|sql|secrets?|env|debug))(?:\/|$)/i

/** Recebe rewrites do middleware para caminhos de sondagem e registra o evento. */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const rota = (url.searchParams.get('rota') || '').slice(0, 300)
  if (!rota || !PADRAO_SONDA.test(rota)) {
    return new NextResponse(null, { status: 404, headers: { 'cache-control': 'no-store' } })
  }

  const banco =
    /(?:^|\/)(?:api\/v1\/)?(?:db|sql|postgres|mysql|adminer|phpmyadmin|pgadmin|dump|backup|\.sql)(?:\/|$)/i.test(
      rota,
    )
  await registrarEventoAdmin(
    {
      tipo: banco ? 'db-sonda' : 'secret-sonda',
      categoria: banco ? 'acesso-db' : 'secrets',
      severidade: 'alto',
      ip: ipAdmin(req),
      detalhe: `sondagem de ${rota}`,
    },
    60,
  )

  return new NextResponse('Não encontrado.', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  })
}

import { NextResponse } from 'next/server'

import { baseUrlAdmin } from '@/lib/admin/config'
import { apagarSessaoAdmin } from '@/lib/admin/sessao'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function origemOk(req: Request): boolean {
  const origin = req.headers.get('origin')
  if (!origin) {
    return req.headers.get('sec-fetch-site') === 'same-origin'
  }
  try {
    const permitidas = new Set([new URL(baseUrlAdmin()).origin, new URL(req.url).origin])
    return permitidas.has(new URL(origin).origin)
  } catch {
    return false
  }
}

/** Chamado pelo cliente ao esconder a aba; apaga e revoga a sessão admin. */
export async function POST(req: Request) {
  if (!origemOk(req)) {
    return NextResponse.json(
      { erro: 'Origem não autorizada.' },
      { status: 403, headers: { 'cache-control': 'no-store' } },
    )
  }
  await apagarSessaoAdmin()
  return new NextResponse(null, {
    status: 204,
    headers: { 'cache-control': 'no-store' },
  })
}

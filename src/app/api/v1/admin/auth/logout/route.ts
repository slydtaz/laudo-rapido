import { NextResponse } from 'next/server'

import { baseUrlAdmin } from '@/lib/admin/config'
import { apagarSessaoAdmin } from '@/lib/admin/sessao'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function origemPermitida(req: Request): boolean {
  const origem = req.headers.get('origin')
  if (!origem) return false
  try {
    const permitidas = new Set([new URL(baseUrlAdmin()).origin, new URL(req.url).origin])
    return permitidas.has(new URL(origem).origin)
  } catch {
    return false
  }
}

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return NextResponse.json(
      { erro: 'Origem não autorizada.' },
      { status: 403, headers: { 'cache-control': 'no-store' } },
    )
  }

  await apagarSessaoAdmin()
  return NextResponse.redirect(new URL('/', baseUrlAdmin()), {
    status: 303,
    headers: { 'cache-control': 'no-store' },
  })
}

export async function GET() {
  return NextResponse.json(
    { erro: 'Método não permitido.' },
    { status: 405, headers: { allow: 'POST', 'cache-control': 'no-store' } },
  )
}

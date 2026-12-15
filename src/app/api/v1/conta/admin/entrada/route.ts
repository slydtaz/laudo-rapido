import { NextResponse } from 'next/server'

import { usuarioElegivelAdmin } from '@/lib/admin/elegibilidade'
import { criarEntradaAdmin } from '@/lib/admin/entrada'
import { ipAdmin } from '@/lib/admin/ip'
import { registrarEventoAdmin } from '@/lib/admin/store'
import { acessoOuErro } from '@/lib/auth/acesso'

/**
 * Gera o link de entrada do admin na hora do clique, evitando depender de um
 * token de 15 min que possa ter expirado com a home aberta.
 */
export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) {
    return new NextResponse(null, { status: 404 })
  }

  const elegivel = await usuarioElegivelAdmin(
    resultado.acesso.usuarioId,
    resultado.acesso.email,
  )
  if (!elegivel) {
    await registrarEventoAdmin(
      {
        tipo: 'acesso-negado',
        categoria: 'acesso-negado',
        severidade: 'medio',
        ip: ipAdmin(req),
        detalhe: 'tentativa de entrada no admin por conta não autorizada',
      },
      60,
    )
    return new NextResponse(null, { status: 404 })
  }

  const token = criarEntradaAdmin(resultado.acesso.usuarioId)
  if (!token) return new NextResponse(null, { status: 404 })

  const destino = new URL('/admin/login', req.url)
  destino.searchParams.set('acesso', token)
  return NextResponse.redirect(destino)
}

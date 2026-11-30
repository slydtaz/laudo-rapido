import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { extrairTokenCookie } from '@/lib/auth/session'
import { desativar2FA } from '@/lib/auth/two-factor'

const esquema = z.object({ codigo: z.string().trim().min(6).max(29) }).strict()

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  let corpo: unknown
  try { corpo = await req.json() } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = esquema.safeParse(corpo)
  if (!dados.success) return Response.json({ erro: 'Informe o código do autenticador ou um código de recuperação.' }, { status: 400 })

  const ok = await desativar2FA(
    resultado.acesso.usuarioId,
    dados.data.codigo,
    extrairTokenCookie(req),
  )
  if (!ok) return Response.json({ erro: 'Código inválido ou autenticação em duas etapas não está ativa.' }, { status: 400 })
  return Response.json({ ok: true })
}

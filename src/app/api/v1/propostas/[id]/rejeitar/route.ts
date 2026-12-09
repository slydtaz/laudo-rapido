import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  PropostaNaoEncontrada,
  rejeitarProposta,
} from '@/lib/propostas/service'
import { SemPermissaoOrganizacao } from '@/lib/organizacao/service'

const esquema = z
  .object({ motivo: z.string().trim().max(500).nullable().optional() })
  .strict()

export async function POST(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  let corpo: unknown = {}
  try {
    corpo = await req.json()
  } catch {
    corpo = {}
  }
  const dados = esquema.safeParse(corpo ?? {})
  if (!dados.success) {
    return Response.json({ erro: 'Motivo inválido.' }, { status: 400 })
  }

  try {
    await rejeitarProposta(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      dados.data.motivo,
    )
    return Response.json({ ok: true })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof PropostaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    throw erro
  }
}

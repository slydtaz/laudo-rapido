import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  atualizarEmailAlertas,
  OrganizacaoInvalida,
} from '@/lib/organizacao/organizacoes'
import { SemPermissaoOrganizacao } from '@/lib/organizacao/service'

const alertasSchema = z
  .object({
    email: z.string().trim().max(254).nullable(),
  })
  .strict()

export async function PATCH(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = alertasSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'E-mail de alertas inválido.' }, { status: 400 })
  }

  try {
    const emailAlertas = await atualizarEmailAlertas(
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      dados.data.email,
    )
    return Response.json({ emailAlertas })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof OrganizacaoInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    throw erro
  }
}

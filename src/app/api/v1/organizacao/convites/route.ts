import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { origemPublica } from '@/lib/auth/email'
import {
  CANAIS_CONVITE,
  ConviteInvalido,
  criarConvite,
  listarConvites,
  PAPEIS_CONVITE,
  PessoaJaMembro,
} from '@/lib/organizacao/convites'
import { SemPermissaoOrganizacao } from '@/lib/organizacao/service'

const criarConviteSchema = z
  .object({
    canal: z.enum(CANAIS_CONVITE),
    email: z.string().trim().max(254).nullable().optional(),
    papel: z.enum(PAPEIS_CONVITE),
    mensagem: z.string().trim().max(280).nullable().optional(),
  })
  .strict()

export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  try {
    const convites = await listarConvites(
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
    )
    return Response.json({ convites })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    throw erro
  }
}

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = criarConviteSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados do convite inválidos.' }, { status: 400 })
  }

  try {
    const convite = await criarConvite(
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      origemPublica(),
      dados.data,
    )
    return Response.json(convite, { status: 201 })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof ConviteInvalido || erro instanceof PessoaJaMembro) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    throw erro
  }
}

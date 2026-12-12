import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  criarOrganizacao,
  listarOrganizacoes,
  OrganizacaoInvalida,
  trocarOrganizacao,
} from '@/lib/organizacao/organizacoes'

const criarOrganizacaoSchema = z
  .object({
    nome: z.string().trim().min(1).max(120),
    emailAlertas: z
      .string()
      .trim()
      .max(254)
      .refine((valor) => !valor || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor), {
        message: 'E-mail de alertas inválido.',
      })
      .nullable()
      .optional(),
  })
  .strict()

export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const organizacoes = await listarOrganizacoes(
    resultado.acesso.usuarioId,
    resultado.acesso.empresaId,
  )
  return Response.json({ organizacoes, ativaId: resultado.acesso.empresaId })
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
  const dados = criarOrganizacaoSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados da organização inválidos.' }, { status: 400 })
  }

  try {
    const organizacao = await criarOrganizacao(resultado.acesso.usuarioId, dados.data)
    await trocarOrganizacao(req, resultado.acesso.usuarioId, organizacao.id)
    return Response.json(
      { organizacao: { ...organizacao, ativo: true } },
      { status: 201 },
    )
  } catch (erro) {
    if (erro instanceof OrganizacaoInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    throw erro
  }
}

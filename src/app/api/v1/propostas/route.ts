import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  criarProposta,
  listarPropostas,
  PropostaInvalida,
  PropostaNaoEncontrada,
  SemPermissaoProposta,
  TIPOS_PROPOSTA,
} from '@/lib/propostas/service'
import { SemPermissaoOrganizacao } from '@/lib/organizacao/service'

const dadosSchema = z
  .object({
    cliente: z.string().trim().min(1).max(200),
    tipo: z.string().trim().min(1).max(100),
    observacoes: z.string().trim().max(2000),
  })
  .strict()

const criarSchema = z
  .object({
    tipo: z.enum(TIPOS_PROPOSTA),
    visitaId: z.uuid().nullable().optional(),
    pastaId: z.uuid().nullable().optional(),
    dados: dadosSchema,
    observacao: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .refine((dados) => dados.tipo !== 'editar_laudo' || Boolean(dados.visitaId), {
    message: 'Informe o laudo a alterar.',
    path: ['visitaId'],
  })

export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  try {
    const propostas = await listarPropostas(
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
    )
    return Response.json({ propostas })
  } catch (erro) {
    if (erro instanceof SemPermissaoProposta) {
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
  const dados = criarSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json(
      { erro: dados.error.issues[0]?.message ?? 'Proposta inválida.' },
      { status: 400 },
    )
  }

  try {
    const proposta = await criarProposta(
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      dados.data,
    )
    return Response.json({ proposta }, { status: 201 })
  } catch (erro) {
    if (erro instanceof SemPermissaoProposta) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof PropostaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof PropostaInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    throw erro
  }
}

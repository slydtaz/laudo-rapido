import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  criarPasta,
  LimiteProfundidade,
  listarPastas,
  PastaDuplicada,
  PastaInvalida,
  PastaNaoEncontrada,
  SemPermissaoPasta,
} from '@/lib/pastas/service'

const criarPastaSchema = z
  .object({
    nome: z.string().trim().min(1).max(80),
    parentId: z.uuid().nullable().optional(),
    escopo: z.enum(['pessoal', 'equipe']).optional(),
  })
  .strict()

function pastaDto(pasta: Awaited<ReturnType<typeof listarPastas>>[number]) {
  return {
    id: pasta.id,
    nome: pasta.nome,
    parentId: pasta.parentId,
    escopo: pasta.escopo,
    criadoEm: pasta.criadoEm?.toISOString() ?? null,
    atualizadoEm: pasta.atualizadoEm?.toISOString() ?? null,
  }
}

export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const pastas = await listarPastas(
    resultado.acesso.empresaId,
    resultado.acesso.usuarioId,
  )
  return Response.json({ pastas: pastas.map(pastaDto) })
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

  const dados = criarPastaSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados da pasta inválidos.' }, { status: 400 })
  }

  try {
    const pasta = await criarPasta(
      dados.data,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
    )
    return Response.json({ pasta: pastaDto(pasta) }, { status: 201 })
  } catch (erro) {
    if (erro instanceof LimiteProfundidade || erro instanceof PastaInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    if (erro instanceof PastaDuplicada) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    if (erro instanceof PastaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof SemPermissaoPasta) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    throw erro
  }
}

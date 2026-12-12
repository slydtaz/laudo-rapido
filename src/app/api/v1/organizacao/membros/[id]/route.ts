import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  AcaoExclusivaProprietario,
  atualizarMembro,
  MembroNaoEncontrado,
  PAPEIS,
  PRIORIDADES,
  SemPermissaoOrganizacao,
  STATUS_MEMBRO,
  UltimoProprietario,
} from '@/lib/organizacao/service'

const atualizarMembroSchema = z
  .object({
    papel: z.enum(PAPEIS).optional(),
    prioridade: z.enum(PRIORIDADES).optional(),
    statusMembro: z.enum(STATUS_MEMBRO).optional(),
  })
  .strict()
  .refine(
    (dados) =>
      dados.papel !== undefined ||
      dados.prioridade !== undefined ||
      dados.statusMembro !== undefined,
  )

export async function PATCH(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = atualizarMembroSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados do membro inválidos.' }, { status: 400 })
  }

  try {
    const membro = await atualizarMembro(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      dados.data,
    )
    return Response.json({ membro })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao || erro instanceof AcaoExclusivaProprietario) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof MembroNaoEncontrado) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof UltimoProprietario) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    throw erro
  }
}

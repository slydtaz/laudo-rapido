import { acessoOuErro } from '@/lib/auth/acesso'
import {
  OrganizacaoNaoEncontrada,
  trocarOrganizacao,
} from '@/lib/organizacao/organizacoes'

export async function POST(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  try {
    await trocarOrganizacao(req, resultado.acesso.usuarioId, id)
    return Response.json({ ok: true, empresaId: id })
  } catch (erro) {
    if (erro instanceof OrganizacaoNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    throw erro
  }
}

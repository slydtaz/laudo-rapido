import { acessoOuErro } from '@/lib/auth/acesso'
import {
  OrganizacaoInvalida,
  OrganizacaoNaoEncontrada,
  sairDaOrganizacao,
} from '@/lib/organizacao/organizacoes'

/** Sai da organização atual e passa a sessão para outra organização ativa. */
export async function POST(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params
  if (id !== resultado.acesso.empresaId) {
    return Response.json(
      { erro: 'Troque para a organização que deseja deixar antes de sair.' },
      { status: 400 },
    )
  }

  try {
    const troca = await sairDaOrganizacao(resultado.acesso.usuarioId, id)
    return Response.json({ ok: true, ...troca })
  } catch (erro) {
    if (erro instanceof OrganizacaoNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof OrganizacaoInvalida) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    throw erro
  }
}

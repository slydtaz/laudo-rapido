import { acessoOuErro } from '@/lib/auth/acesso'
import {
  aprovarProposta,
  PropostaInvalida,
  PropostaNaoEncontrada,
  VisitaConcluida,
  VisitaNaoEncontrada,
} from '@/lib/propostas/service'
import { SemPermissaoOrganizacao } from '@/lib/organizacao/service'

export async function POST(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  try {
    const aprovada = await aprovarProposta(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
    )
    return Response.json({ ok: true, ...aprovada })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof PropostaNaoEncontrada || erro instanceof VisitaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof VisitaConcluida) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    if (erro instanceof PropostaInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    throw erro
  }
}

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  ConviteNaoEncontrado,
  revogarConvite,
} from '@/lib/organizacao/convites'
import { SemPermissaoOrganizacao } from '@/lib/organizacao/service'

export async function DELETE(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  try {
    await revogarConvite(id, resultado.acesso.empresaId, resultado.acesso.usuarioId)
    return Response.json({ ok: true })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof ConviteNaoEncontrado) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    throw erro
  }
}

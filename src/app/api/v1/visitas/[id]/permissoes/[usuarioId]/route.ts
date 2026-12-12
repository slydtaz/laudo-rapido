import { acessoOuErro } from '@/lib/auth/acesso'
import {
  PermissaoInvalida,
  removerPermissao,
  SemPermissaoVisita,
} from '@/lib/visita/permissoes'

export async function DELETE(
  req: Request,
  contexto: { params: Promise<{ id: string; usuarioId: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id, usuarioId } = await contexto.params

  try {
    await removerPermissao(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      usuarioId,
    )
    return Response.json({ ok: true })
  } catch (erro) {
    if (erro instanceof SemPermissaoVisita) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof PermissaoInvalida) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    throw erro
  }
}

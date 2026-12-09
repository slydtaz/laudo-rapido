import { acessoOuErro } from '@/lib/auth/acesso'
import {
  cancelarProposta,
  PropostaNaoEncontrada,
} from '@/lib/propostas/service'

export async function DELETE(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  try {
    await cancelarProposta(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
    )
    return Response.json({ ok: true })
  } catch (erro) {
    if (erro instanceof PropostaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    throw erro
  }
}

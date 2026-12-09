import { acessoOuErro } from '@/lib/auth/acesso'
import { visitaDto } from '@/lib/visita/dto'
import {
  HistoricoBloqueado,
  reverterParaVersao,
  VersaoNaoEncontrada,
} from '@/lib/visita/historico'
import { visitaComAcesso } from '@/lib/visita/acesso'

export async function POST(
  req: Request,
  contexto: { params: Promise<{ id: string; versaoId: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id, versaoId } = await contexto.params

  const visita = await visitaComAcesso(
    id,
    resultado.acesso.empresaId,
    resultado.acesso.usuarioId,
    'editar',
  )
  if (!visita) {
    return Response.json({ erro: 'Laudo não encontrado.' }, { status: 404 })
  }

  try {
    const revertida = await reverterParaVersao(
      id,
      versaoId,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
    )
    return Response.json({ visita: visitaDto(revertida) })
  } catch (erro) {
    if (erro instanceof VersaoNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof HistoricoBloqueado) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    throw erro
  }
}

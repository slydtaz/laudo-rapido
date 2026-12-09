import { acessoOuErro } from '@/lib/auth/acesso'
import { listarHistorico } from '@/lib/visita/historico'
import { visitaComAcesso } from '@/lib/visita/acesso'

export async function GET(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  const visita = await visitaComAcesso(
    id,
    resultado.acesso.empresaId,
    resultado.acesso.usuarioId,
    'ler',
  )
  if (!visita) {
    return Response.json({ erro: 'Laudo não encontrado.' }, { status: 404 })
  }

  const versoes = await listarHistorico(id, resultado.acesso.empresaId)
  return Response.json({ versoes })
}

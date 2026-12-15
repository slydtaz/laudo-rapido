import { acessoOuErro } from '@/lib/auth/acesso'
import { RecursoPlanoLimitado, respostaRecursoPlanoLimitado } from '@/lib/saas/guardas'
import { LimiteLaudosPlano, respostaLimiteLaudos } from '@/lib/saas/limites'
import { visitaDto } from '@/lib/visita/dto'
import { listarVisitasComAcesso } from '@/lib/visita/acesso'
import { criarVisita, criarVisitaSchema, ModeloNaoEncontrado, SemPermissaoCriarVisita, VisitaNaoEncontrada } from '@/lib/visita/service'

export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const visitas = await listarVisitasComAcesso(acesso.empresaId, acesso.usuarioId)
  return Response.json({ visitas: visitas.map(visitaDto) })
}

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = criarVisitaSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados da visita inválidos.' }, { status: 400 })
  }

  // RF-08: o tenant vem da sessão; qualquer empresaId no corpo é ignorado.
  try {
    const visita = await criarVisita(dados.data, acesso.empresaId, acesso.usuarioId)
    return Response.json({ visita: visitaDto(visita) }, { status: 201 })
  } catch (erro) {
    if (erro instanceof ModeloNaoEncontrado) {
      return Response.json({ erro: 'Modelo de visita não encontrado.' }, { status: 404 })
    }
    if (erro instanceof SemPermissaoCriarVisita) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof VisitaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof LimiteLaudosPlano) {
      return respostaLimiteLaudos(erro)
    }
    if (erro instanceof RecursoPlanoLimitado) {
      return respostaRecursoPlanoLimitado(erro)
    }
    throw erro
  }
}

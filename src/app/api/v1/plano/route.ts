import { acessoOuErro } from '@/lib/auth/acesso'
import { anunciosDoPlano } from '@/lib/saas/anuncios'
import { obterPlanoEfetivo } from '@/lib/saas/assinatura'
import { contarLaudosCriadosNoDia } from '@/lib/saas/limites'

/**
 * Plano efetivo da organização e anúncios ativos. O `empresaId` vem da sessão;
 * o cliente nunca informa o plano. Sem anúncios para planos pagos.
 */
export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const plano = await obterPlanoEfetivo(resultado.acesso.empresaId)
  const anuncios = await anunciosDoPlano(plano.id)
  const laudosCriadosHoje = await contarLaudosCriadosNoDia(resultado.acesso.empresaId)

  return Response.json(
    {
      plano: {
        id: plano.id,
        status: plano.status,
        recursos: plano.recursos,
        assentos: plano.assentos,
        periodoFim: plano.periodoFim,
      },
      uso: {
        laudosCriadosHoje,
        limiteLaudosDia: plano.recursos.limiteLaudosDia,
      },
      anuncios,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

import { acessoOuErro } from '@/lib/auth/acesso'
import { billingAtivo, PLANOS_PAGAVEIS } from '@/lib/billing/config'
import { anunciosDoPlano } from '@/lib/saas/anuncios'
import { obterPlanoEfetivo, obterRegistroPlano } from '@/lib/saas/assinatura'
import { contarLaudosCriadosNoDia } from '@/lib/saas/limites'

/**
 * Plano efetivo da organização e anúncios ativos. O `empresaId` vem da sessão;
 * o cliente nunca informa o plano. Sem anúncios para planos pagos.
 */
export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const plano = await obterPlanoEfetivo(resultado.acesso.empresaId)
  const registro = await obterRegistroPlano(resultado.acesso.empresaId)
  const anuncios = await anunciosDoPlano(plano.id)
  const laudosCriadosHoje = await contarLaudosCriadosNoDia(resultado.acesso.empresaId)
  const ativo = billingAtivo()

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
      billing: {
        ativo,
        gateway: ativo ? 'asaas' : null,
        planos: ativo ? [...PLANOS_PAGAVEIS] : [],
      },
      assinatura: {
        origem: registro?.origem ?? null,
        gerenciada: Boolean(registro?.gatewayAssinaturaId && registro.origem === 'gateway'),
        statusGateway: registro?.status ?? null,
      },
      anuncios,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

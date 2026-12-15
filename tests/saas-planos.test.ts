import { describe, expect, it } from 'vitest'

import type { PlanoEmpresa } from '../src/lib/db/schema'
import { resolverPlano } from '../src/lib/saas/assinatura'
import { PLANO_RECURSOS, planoExibeAnuncios, planoInclui } from '../src/lib/saas/planos'

function registro(parcial: Partial<PlanoEmpresa> = {}): PlanoEmpresa {
  return {
    empresaId: '00000000-0000-0000-0000-000000000000',
    planoId: 'pro',
    status: 'ativa',
    origem: 'manual',
    assentos: null,
    precoCentavos: 2990,
    moeda: 'BRL',
    trialAte: null,
    periodoFim: null,
    gatewayClienteId: null,
    gatewayAssinaturaId: null,
    observacao: null,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
    ...parcial,
  }
}

describe('planos e entitlements', () => {
  it('mantém anúncios só no Gratuito e remove em Pro/Equipe/Enterprise', () => {
    expect(planoExibeAnuncios('gratuito')).toBe(true)
    expect(planoExibeAnuncios('pro')).toBe(false)
    expect(planoExibeAnuncios('equipe')).toBe(false)
    expect(planoExibeAnuncios('empresas')).toBe(false)
  })

  it('define os recursos corporativos do Enterprise', () => {
    expect(PLANO_RECURSOS.empresas).toMatchObject({
      anuncios: false,
      sso: true,
      api: true,
      auditoriaExportavel: true,
      marcaPropria: true,
      modelosPersonalizados: true,
      limiteLaudosDia: null,
      suporte: 'dedicado',
    })
    expect(planoInclui('empresas', 'sso')).toBe(true)
    expect(planoInclui('pro', 'sso')).toBe(false)
  })

  it('limita o Gratuito a 2 laudos/dia e modelos prontos; planos pagos liberam modelos personalizados', () => {
    expect(PLANO_RECURSOS.gratuito).toMatchObject({
      limiteLaudosDia: 2,
      modelosPersonalizados: false,
      anuncios: true,
    })
    for (const pago of ['pro', 'equipe', 'empresas'] as const) {
      expect(PLANO_RECURSOS[pago].limiteLaudosDia, pago).toBeNull()
      expect(PLANO_RECURSOS[pago].modelosPersonalizados, pago).toBe(true)
    }
    expect(planoInclui('gratuito', 'modelosPersonalizados')).toBe(false)
    expect(planoInclui('pro', 'modelosPersonalizados')).toBe(true)
  })

  it('cai para o Gratuito sem registro ou com contrato suspenso', () => {
    expect(resolverPlano(null).id).toBe('gratuito')
    expect(resolverPlano(registro({ status: 'cancelada' })).id).toBe('gratuito')
    expect(resolverPlano(registro({ status: 'inadimplente' })).id).toBe('gratuito')
  })

  it('respeita vigência do contrato e do trial', () => {
    const futuro = new Date(Date.now() + 86_400_000)
    const passado = new Date(Date.now() - 86_400_000)

    expect(resolverPlano(registro({ periodoFim: futuro })).id).toBe('pro')
    expect(resolverPlano(registro({ periodoFim: passado })).id).toBe('gratuito')
    expect(resolverPlano(registro({ status: 'trial', trialAte: futuro })).status).toBe('trial')
    expect(resolverPlano(registro({ status: 'trial', trialAte: passado })).id).toBe('gratuito')
  })

  it('não deixa o cliente escolher um plano inválido', () => {
    const invalido = registro({ planoId: 'ouro' as PlanoEmpresa['planoId'] })
    expect(resolverPlano(invalido).id).toBe('gratuito')
  })
})

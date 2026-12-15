import { CATALOGO_PLANOS, type IdPlano } from '@/lib/saas/planos'

/** Planos vendidos pelo checkout automático. Enterprise segue sob consulta. */
export type PlanoPagavel = 'pro' | 'equipe'

export const PLANOS_PAGAVEIS: readonly PlanoPagavel[] = ['pro', 'equipe']

export type ConfigAsaas = {
  apiKey: string
  apiUrl: string
  checkoutBaseUrl: string
  appUrl: string
  billingTypes: string[]
}

export class ErroConfigBilling extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroConfigBilling'
  }
}

function booleano(valor: string | undefined): boolean {
  const normalizado = (valor ?? '').trim().toLowerCase()
  return normalizado === '1' || normalizado === 'true' || normalizado === 'sim' || normalizado === 'on'
}

/**
 * A contratação só aparece para o usuário quando explicitamente ligada e com
 * a chave do Asaas presente. Enquanto o dono não criar a conta/configurar a
 * Vercel, a produção continua no card "Planos pagos chegando em breve".
 */
export function billingAtivo(): boolean {
  return booleano(process.env.BILLING_ATIVO) && Boolean(process.env.ASAAS_API_KEY?.trim())
}

export function segredoWebhookAsaas(): string | null {
  const segredo = process.env.ASAAS_WEBHOOK_SECRET?.trim()
  return segredo ? segredo : null
}

export function obterConfigAsaas(): ConfigAsaas {
  const apiKey = process.env.ASAAS_API_KEY?.trim()
  if (!apiKey) throw new ErroConfigBilling('ASAAS_API_KEY não configurada.')

  const apiUrl = (
    process.env.ASAAS_API_URL?.trim() || 'https://api.asaas.com/v3'
  ).replace(/\/+$/, '')
  const sandbox = /sandbox/i.test(apiUrl)
  const checkoutBaseUrl = (
    process.env.ASAAS_CHECKOUT_BASE_URL?.trim() ||
    (sandbox
      ? 'https://sandbox.asaas.com/checkoutSession/show'
      : 'https://asaas.com/checkoutSession/show')
  ).replace(/\/+$/, '')
  const appUrl = (
    process.env.APP_URL?.trim() || 'https://laudo-rapido.vercel.app'
  ).replace(/\/+$/, '')

  const billingTypes = (
    process.env.ASAAS_BILLING_TYPES?.trim() || 'CREDIT_CARD'
  )
    .split(',')
    .map((item) => item.trim().toUpperCase())
    .filter((item) => item === 'CREDIT_CARD' || item === 'PIX')

  return {
    apiKey,
    apiUrl,
    checkoutBaseUrl,
    appUrl,
    billingTypes: billingTypes.length > 0 ? billingTypes : ['CREDIT_CARD'],
  }
}

export function ehPlanoPagavel(valor: unknown): valor is PlanoPagavel {
  return valor === 'pro' || valor === 'equipe'
}

export function dadosPlanoPagavel(planoId: PlanoPagavel) {
  const plano = CATALOGO_PLANOS.find((item) => item.id === planoId)
  if (!plano || plano.precoNumero === null || plano.precoNumero <= 0) {
    throw new ErroConfigBilling(`Plano ${planoId} sem preço configurado.`)
  }
  return {
    id: planoId as IdPlano,
    nomeChave: plano.nome,
    valorReais: plano.precoNumero,
    valorCentavos: Math.round(plano.precoNumero * 100),
  }
}

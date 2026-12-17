import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as checkoutPost } from '../src/app/api/v1/planos/checkout/route'
import { POST as cancelarPost } from '../src/app/api/v1/planos/cancelar/route'
import { POST as webhookPost } from '../src/app/api/webhooks/asaas/route'
import { GET as getPlano } from '../src/app/api/v1/plano/route'
import { billingAtivo } from '../src/lib/billing/config'
import { criarSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import {
  checkoutsAssinatura,
  empresas,
  eventosBilling,
  membrosOrganizacao,
  pagamentosBilling,
  planosEmpresa,
  usuarios,
} from '../src/lib/db/schema'

const CHAVES_ENV = [
  'BILLING_ATIVO',
  'ASAAS_API_KEY',
  'ASAAS_API_URL',
  'ASAAS_CHECKOUT_BASE_URL',
  'ASAAS_BILLING_TYPES',
  'ASAAS_WEBHOOK_SECRET',
  'APP_URL',
  'EMAIL_PERMITIDO',
  'SESSION_SECRET',
] as const
const ORIGINAIS: Record<string, string | undefined> = Object.fromEntries(
  CHAVES_ENV.map((chave) => [chave, process.env[chave]]),
)

let empresaId = ''
let usuarioDonoId = ''
let usuarioLeitorId = ''
let tokenDono = ''
let tokenLeitor = ''

function req(
  caminho: string,
  opcoes: {
    metodo?: string
    token?: string
    corpo?: unknown
    headers?: Record<string, string>
  } = {},
) {
  const { metodo = 'GET', token = tokenDono, corpo, headers = {} } = opcoes
  return new Request(`http://localhost${caminho}`, {
    method: metodo,
    headers: {
      ...(token ? { cookie: `sessao=${token}` } : {}),
      origin: 'http://localhost',
      ...(corpo === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  })
}

function configurarAsaas() {
  process.env.BILLING_ATIVO = '1'
  process.env.ASAAS_API_KEY = 'chave-asaas-teste'
  process.env.ASAAS_API_URL = 'https://api-sandbox.asaas.com/v3'
  process.env.ASAAS_CHECKOUT_BASE_URL = 'https://sandbox.asaas.com/checkoutSession/show'
  process.env.ASAAS_WEBHOOK_SECRET = 'segredo-webhook-asaas-com-mais-de-32-caracteres'
  process.env.APP_URL = 'https://laudo-rapido.vercel.app'
}

async function criarCheckoutPendente(id = 'chk-1', planoId: 'pro' | 'equipe' = 'pro') {
  const [linha] = await db
    .insert(checkoutsAssinatura)
    .values({
      empresaId,
      planoId,
      gatewayCheckoutId: id,
      gatewayUrl: `https://sandbox.asaas.com/checkoutSession/show?id=${id}`,
      status: 'pendente',
      externalReference: `lr:${empresaId}:${planoId}:nonce-${id}`,
      valorCentavos: planoId === 'pro' ? 2990 : 7990,
      expiraEm: new Date(Date.now() + 60 * 60 * 1000),
    })
    .returning()
  return linha
}

beforeEach(async () => {
  for (const chave of CHAVES_ENV) delete process.env[chave]
  process.env.EMAIL_PERMITIDO = 'billing@planos.local'
  process.env.SESSION_SECRET = 'segredo-testes-billing-asaas-32b'
  setBancoAtivo(await criarBancoTeste())

  const [empresa] = await db.insert(empresas).values({ nome: 'Org Billing' }).returning()
  empresaId = empresa.id
  const [dono] = await db
    .insert(usuarios)
    .values({ empresaId, email: 'billing@planos.local', papel: 'proprietario' })
    .returning()
  const [leitor] = await db
    .insert(usuarios)
    .values({ empresaId, email: 'leitor@planos.local', papel: 'leitor' })
    .returning()
  usuarioDonoId = dono.id
  usuarioLeitorId = leitor.id
  await db.insert(membrosOrganizacao).values([
    { empresaId, usuarioId: dono.id, papel: 'proprietario', statusMembro: 'ativo' },
    { empresaId, usuarioId: leitor.id, papel: 'leitor', statusMembro: 'ativo' },
  ])
  tokenDono = await criarSessao(dono.id, empresaId)
  tokenLeitor = await criarSessao(leitor.id, empresaId)
})

afterEach(() => {
  setBancoAtivo(undefined)
  vi.unstubAllGlobals()
  for (const chave of CHAVES_ENV) {
    const valor = ORIGINAIS[chave]
    if (valor === undefined) delete process.env[chave]
    else process.env[chave] = valor
  }
})

describe('configuração do billing Asaas', () => {
  it('só ativa com flag e chave presentes', () => {
    expect(billingAtivo()).toBe(false)
    process.env.BILLING_ATIVO = '1'
    expect(billingAtivo()).toBe(false)
    process.env.ASAAS_API_KEY = 'chave'
    expect(billingAtivo()).toBe(true)
    process.env.BILLING_ATIVO = '0'
    expect(billingAtivo()).toBe(false)
  })

  it('retorna billing indisponível sem configuração', async () => {
    const resposta = await checkoutPost(
      req('/api/v1/planos/checkout', { metodo: 'POST', corpo: { planoId: 'pro' } }),
    )
    expect(resposta.status).toBe(503)
    expect(((await resposta.json()) as { codigo: string }).codigo).toBe('BILLING_INDISPONIVEL')
  })
})

describe('checkout Asaas', () => {
  it('cria checkout recorrente, grava a trilha e reaproveita link pendente', async () => {
    configurarAsaas()
    const fetchMock = vi.fn(async () => Response.json({ id: 'chk-123' }))
    vi.stubGlobal('fetch', fetchMock)

    const resposta = await checkoutPost(
      req('/api/v1/planos/checkout', { metodo: 'POST', corpo: { planoId: 'pro' } }),
    )
    expect(resposta.status).toBe(201)
    const corpo = (await resposta.json()) as { url: string; checkoutId: string }
    expect(corpo.checkoutId).toBe('chk-123')
    expect(corpo.url).toBe('https://sandbox.asaas.com/checkoutSession/show?id=chk-123')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api-sandbox.asaas.com/v3/checkouts')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).access_token).toBe('chave-asaas-teste')
    const enviado = JSON.parse(String(init.body)) as Record<string, unknown>
    expect(enviado.chargeTypes).toEqual(['RECURRENT'])
    expect(enviado.billingTypes).toEqual(['CREDIT_CARD'])
    expect(enviado.externalReference).toMatch(
      new RegExp(`^lr:${empresaId}:pro:[A-Za-z0-9_-]+$`),
    )
    expect((enviado.items as Array<{ value: number }>)[0]?.value).toBe(29.9)
    expect((enviado.subscription as { cycle: string }).cycle).toBe('MONTHLY')
    expect(enviado.callback).toEqual({
      successUrl: 'https://laudo-rapido.vercel.app/planos?billing=sucesso',
      cancelUrl: 'https://laudo-rapido.vercel.app/planos?billing=cancelado',
      expiredUrl: 'https://laudo-rapido.vercel.app/planos?billing=expirado',
    })

    const [linha] = await db.select().from(checkoutsAssinatura)
    expect(linha.status).toBe('pendente')
    expect(linha.planoId).toBe('pro')
    expect(linha.valorCentavos).toBe(2990)
    expect(linha.criadoPor).toBe(usuarioDonoId)

    const segunda = await checkoutPost(
      req('/api/v1/planos/checkout', { metodo: 'POST', corpo: { planoId: 'pro' } }),
    )
    expect(segunda.status).toBe(201)
    const corpo2 = (await segunda.json()) as { checkoutId: string; reaproveitado: boolean }
    expect(corpo2.checkoutId).toBe('chk-123')
    expect(corpo2.reaproveitado).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('bloqueia leitor, plano inválido e sessão ausente', async () => {
    configurarAsaas()
    const leitor = await checkoutPost(
      req('/api/v1/planos/checkout', {
        metodo: 'POST',
        token: tokenLeitor,
        corpo: { planoId: 'pro' },
      }),
    )
    expect(leitor.status).toBe(403)

    const invalido = await checkoutPost(
      req('/api/v1/planos/checkout', { metodo: 'POST', corpo: { planoId: 'empresas' } }),
    )
    expect(invalido.status).toBe(400)

    const semSessao = await checkoutPost(
      req('/api/v1/planos/checkout', { metodo: 'POST', token: '', corpo: { planoId: 'pro' } }),
    )
    expect(semSessao.status).toBe(401)
  })
})

describe('webhook Asaas', () => {
  it('exige segredo válido e falha fechado sem segredo', async () => {
    const semSegredo = await webhookPost(
      new Request('http://localhost/api/webhooks/asaas', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: 'evt_0', event: 'CHECKOUT_PAID' }),
      }),
    )
    expect(semSegredo.status).toBe(503)

    configurarAsaas()
    const errado = await webhookPost(
      new Request('http://localhost/api/webhooks/asaas', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'asaas-access-token': 'errado',
        },
        body: JSON.stringify({ id: 'evt_0', event: 'CHECKOUT_PAID' }),
      }),
    )
    expect(errado.status).toBe(401)
  })

  it('ativa plano no CHECKOUT_PAID, é idempotente e acompanha pagamento/vencimento/cancelamento', async () => {
    configurarAsaas()
    const checkout = await criarCheckoutPendente('chk-1', 'pro')
    const segredo = process.env.ASAAS_WEBHOOK_SECRET!

    async function enviar(evento: Record<string, unknown>) {
      return webhookPost(
        new Request('http://localhost/api/webhooks/asaas', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'asaas-access-token': segredo,
          },
          body: JSON.stringify(evento),
        }),
      )
    }

    const pago = await enviar({
      id: 'evt_1',
      event: 'CHECKOUT_PAID',
      checkout: { id: checkout.gatewayCheckoutId, customer: 'cus_1' },
    })
    expect(pago.status).toBe(200)
    expect(((await pago.json()) as { status: string }).status).toBe('processado')

    const [plano] = await db.select().from(planosEmpresa)
    expect(plano).toMatchObject({
      empresaId,
      planoId: 'pro',
      status: 'ativa',
      origem: 'gateway',
      precoCentavos: 2990,
      gatewayClienteId: 'cus_1',
    })
    expect(plano.periodoFim?.getTime()).toBeGreaterThan(Date.now() + 25 * 24 * 60 * 60 * 1000)
    const [checkoutPago] = await db.select().from(checkoutsAssinatura)
    expect(checkoutPago.status).toBe('pago')

    const repetido = await enviar({
      id: 'evt_1',
      event: 'CHECKOUT_PAID',
      checkout: { id: checkout.gatewayCheckoutId, customer: 'cus_1' },
    })
    expect(repetido.status).toBe(200)
    expect(((await repetido.json()) as { status: string }).status).toBe('duplicado')
    expect(await db.select().from(eventosBilling)).toHaveLength(1)

    const recebido = await enviar({
      id: 'evt_2',
      event: 'PAYMENT_RECEIVED',
      payment: {
        id: 'pay_1',
        customer: 'cus_1',
        subscription: 'sub_1',
        value: 29.9,
        dueDate: '2027-01-15',
        confirmedDate: '2027-01-15 10:00:00',
      },
    })
    expect(recebido.status).toBe(200)
    const [planoRenovado] = await db.select().from(planosEmpresa)
    expect(planoRenovado.gatewayAssinaturaId).toBe('sub_1')
    expect(planoRenovado.periodoFim?.toISOString().startsWith('2027-02-14')).toBe(true)
    const pagamentos = await db.select().from(pagamentosBilling)
    expect(pagamentos).toHaveLength(1)
    expect(pagamentos[0]).toMatchObject({
      gatewayPagamentoId: 'pay_1',
      empresaId,
      planoId: 'pro',
      status: 'recebido',
      valorCentavos: 2990,
    })

    const vencido = await enviar({
      id: 'evt_3',
      event: 'PAYMENT_OVERDUE',
      payment: {
        id: 'pay_2',
        customer: 'cus_1',
        subscription: 'sub_1',
        value: 29.9,
        dueDate: '2027-02-15',
      },
    })
    expect(vencido.status).toBe(200)
    const [planoVencido] = await db.select().from(planosEmpresa)
    expect(planoVencido.status).toBe('inadimplente')

    const removida = await enviar({
      id: 'evt_4',
      event: 'SUBSCRIPTION_DELETED',
      subscription: { id: 'sub_1', customer: 'cus_1', status: 'INACTIVE', deleted: true },
    })
    expect(removida.status).toBe(200)
    const [planoCancelado] = await db.select().from(planosEmpresa)
    expect(planoCancelado.status).toBe('cancelada')
    expect(planoCancelado.gatewayAssinaturaId).toBeNull()
  })

  it('ignora PAYMENT_CONFIRMED com externalReference sem checkout local', async () => {
    configurarAsaas()
    const segredo = process.env.ASAAS_WEBHOOK_SECRET!
    const referencia = `lr:${empresaId}:pro:forjado`
    const resposta = await webhookPost(
      new Request('http://localhost/api/webhooks/asaas', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'asaas-access-token': segredo,
        },
        body: JSON.stringify({
          id: 'evt_forjado',
          event: 'PAYMENT_CONFIRMED',
          payment: {
            id: 'pay_forjado',
            value: 0.01,
            dueDate: '2027-01-15',
            customer: 'cus_forjado',
            subscription: 'sub_forjado',
            externalReference: referencia,
          },
          subscription: {
            id: 'sub_forjado',
            customer: 'cus_forjado',
            externalReference: referencia,
            status: 'ACTIVE',
          },
        }),
      }),
    )
    expect(resposta.status).toBe(200)
    expect(((await resposta.json()) as { status: string }).status).toBe('ignorado')
    expect(await db.select().from(planosEmpresa)).toHaveLength(0)
  })

  it('rejeita CHECKOUT_PAID com valor divergente do checkout local', async () => {
    configurarAsaas()
    const checkout = await criarCheckoutPendente('chk-divergente', 'pro')
    const segredo = process.env.ASAAS_WEBHOOK_SECRET!
    const resposta = await webhookPost(
      new Request('http://localhost/api/webhooks/asaas', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'asaas-access-token': segredo,
        },
        body: JSON.stringify({
          id: 'evt_divergente',
          event: 'CHECKOUT_PAID',
          checkout: {
            id: checkout.gatewayCheckoutId,
            customer: 'cus_1',
            value: 0.01,
          },
        }),
      }),
    )
    expect(resposta.status).toBe(400)
    expect(await db.select().from(planosEmpresa)).toHaveLength(0)
    const [checkoutAtual] = await db.select().from(checkoutsAssinatura)
    expect(checkoutAtual.status).toBe('pendente')
  })

  it('aceita CHECKOUT_PAID com acréscimo legítimo e registra o valor canônico', async () => {
    configurarAsaas()
    const checkout = await criarCheckoutPendente('chk-acrescimo', 'pro')
    const segredo = process.env.ASAAS_WEBHOOK_SECRET!
    const resposta = await webhookPost(
      new Request('http://localhost/api/webhooks/asaas', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'asaas-access-token': segredo,
        },
        body: JSON.stringify({
          id: 'evt_acrescimo',
          event: 'CHECKOUT_PAID',
          checkout: {
            id: checkout.gatewayCheckoutId,
            customer: 'cus_1',
            value: 35,
          },
        }),
      }),
    )
    expect(resposta.status).toBe(200)
    expect(((await resposta.json()) as { status: string }).status).toBe('processado')
    const [plano] = await db.select().from(planosEmpresa)
    expect(plano.precoCentavos).toBe(2990)
    const [evento] = await db.select().from(eventosBilling)
    expect(evento.valorCentavos).toBe(2990)
  })

  it('aceita PAYMENT_CONFIRMED quando a referência pertence a um checkout local', async () => {
    configurarAsaas()
    const checkout = await criarCheckoutPendente('chk-referencia', 'pro')
    const segredo = process.env.ASAAS_WEBHOOK_SECRET!
    const resposta = await webhookPost(
      new Request('http://localhost/api/webhooks/asaas', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'asaas-access-token': segredo,
        },
        body: JSON.stringify({
          id: 'evt_referencia',
          event: 'PAYMENT_CONFIRMED',
          payment: {
            id: 'pay_referencia',
            value: 29.9,
            dueDate: '2027-01-15',
            customer: 'cus_ref',
            subscription: 'sub_ref',
            externalReference: checkout.externalReference,
          },
          subscription: {
            id: 'sub_ref',
            customer: 'cus_ref',
            externalReference: checkout.externalReference,
            status: 'ACTIVE',
          },
        }),
      }),
    )
    expect(resposta.status).toBe(200)
    expect(((await resposta.json()) as { status: string }).status).toBe('processado')
    const [plano] = await db.select().from(planosEmpresa)
    expect(plano).toMatchObject({ empresaId, planoId: 'pro', status: 'ativa', origem: 'gateway' })
    const [checkoutAtual] = await db.select().from(checkoutsAssinatura)
    expect(checkoutAtual.status).toBe('pago')
  })

  it('marca evento desconhecido como ignorado sem erro', async () => {
    configurarAsaas()
    const resposta = await webhookPost(
      new Request('http://localhost/api/webhooks/asaas', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'asaas-access-token': process.env.ASAAS_WEBHOOK_SECRET!,
        },
        body: JSON.stringify({ id: 'evt_x', event: 'EVENTO_NOVO' }),
      }),
    )
    expect(resposta.status).toBe(200)
    expect(((await resposta.json()) as { status: string }).status).toBe('ignorado')
  })
})

describe('cancelamento e exposição do billing', () => {
  it('cancela assinatura no Asaas e volta ao Gratuito', async () => {
    configurarAsaas()
    await db.insert(planosEmpresa).values({
      empresaId,
      planoId: 'pro',
      status: 'ativa',
      origem: 'gateway',
      precoCentavos: 2990,
      periodoFim: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      gatewayClienteId: 'cus_1',
      gatewayAssinaturaId: 'sub_1',
    })
    const fetchMock = vi.fn(async () => Response.json({ deleted: true }))
    vi.stubGlobal('fetch', fetchMock)

    const resposta = await cancelarPost(
      req('/api/v1/planos/cancelar', { metodo: 'POST', corpo: {} }),
    )
    expect(resposta.status).toBe(200)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api-sandbox.asaas.com/v3/subscriptions/sub_1')
    expect(init.method).toBe('DELETE')

    const [plano] = await db.select().from(planosEmpresa)
    expect(plano.status).toBe('cancelada')
    expect(plano.gatewayAssinaturaId).toBeNull()
  })

  it('expõe billing ativo e planos pagáveis no /api/v1/plano', async () => {
    configurarAsaas()
    const resposta = await getPlano(req('/api/v1/plano'))
    expect(resposta.status).toBe(200)
    const corpo = (await resposta.json()) as {
      billing: { ativo: boolean; gateway: string; planos: string[] }
      assinatura: { origem: string | null; gerenciada: boolean }
    }
    expect(corpo.billing).toEqual({
      ativo: true,
      gateway: 'asaas',
      planos: ['pro', 'equipe'],
    })
    expect(corpo.assinatura).toMatchObject({ origem: null, gerenciada: false })
  })
})

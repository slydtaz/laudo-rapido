import { randomBytes } from 'node:crypto'

import { and, desc, eq } from 'drizzle-orm'

import { db } from '@/lib/db/client'
import {
  checkoutsAssinatura,
  eventosBilling,
  pagamentosBilling,
  planosEmpresa,
  type CheckoutAssinatura,
  type EventoBilling,
  type PlanoEmpresa,
} from '@/lib/db/schema'
import { obterPlanoEfetivo, obterRegistroPlano } from '@/lib/saas/assinatura'
import type { IdPlano } from '@/lib/saas/planos'

import { criarCheckoutAsaas, dataHoraAsaas, ErroAsaas, removerAssinaturaAsaas } from './asaas'
import {
  billingAtivo,
  dadosPlanoPagavel,
  ehPlanoPagavel,
  ErroConfigBilling,
  obterConfigAsaas,
  type PlanoPagavel,
} from './config'

const GATEWAY = 'asaas'
const NOMES_PLANO: Record<PlanoPagavel, string> = { pro: 'Pro', equipe: 'Equipe' }

export class ErroBilling extends Error {
  constructor(
    readonly codigo: string,
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem)
    this.name = 'ErroBilling'
  }
}

export function respostaErroBilling(erro: ErroBilling): Response {
  return Response.json(
    { ok: false, erro: erro.message, codigo: erro.codigo },
    { status: erro.status, headers: { 'Cache-Control': 'no-store' } },
  )
}

function mapearErroGateway(erro: unknown): ErroBilling {
  if (erro instanceof ErroBilling) return erro
  if (erro instanceof ErroConfigBilling) {
    return new ErroBilling('BILLING_NAO_CONFIGURADO', 503, erro.message)
  }
  if (erro instanceof ErroAsaas) {
    console.error(`Asaas erro (${erro.status}): ${erro.message}`)
    return new ErroBilling(
      'GATEWAY_ERRO',
      502,
      'O provedor de pagamento não respondeu como esperado. Tente novamente em instantes.',
    )
  }
  console.error('Erro interno de billing:', erro)
  return new ErroBilling('BILLING_ERRO', 500, 'Não foi possível concluir a operação de cobrança.')
}

type RespostaCheckout = {
  url: string
  checkoutId: string
  expiraEm: string | null
  reaproveitado: boolean
}

export async function iniciarCheckout(
  empresaId: string,
  planoId: unknown,
  usuarioId?: string | null,
): Promise<RespostaCheckout> {
  if (!billingAtivo()) {
    throw new ErroBilling(
      'BILLING_INDISPONIVEL',
      503,
      'A contratação de planos pagos ainda não está disponível.',
    )
  }
  if (!ehPlanoPagavel(planoId)) {
    throw new ErroBilling('PLANO_INVALIDO', 400, 'Plano não disponível para contratação.')
  }

  const planoAtual = await obterPlanoEfetivo(empresaId)
  if (planoAtual.id === planoId && planoAtual.status === 'ativa') {
    throw new ErroBilling('PLANO_JA_ATIVO', 409, 'Este plano já está ativo na organização.')
  }

  const agora = new Date()
  const [pendente] = await db
    .select()
    .from(checkoutsAssinatura)
    .where(
      and(
        eq(checkoutsAssinatura.empresaId, empresaId),
        eq(checkoutsAssinatura.planoId, planoId),
        eq(checkoutsAssinatura.gateway, GATEWAY),
        eq(checkoutsAssinatura.status, 'pendente'),
      ),
    )
    .orderBy(desc(checkoutsAssinatura.criadoEm))
    .limit(1)

  if (pendente && (!pendente.expiraEm || pendente.expiraEm.getTime() > agora.getTime())) {
    return {
      url: pendente.gatewayUrl,
      checkoutId: pendente.gatewayCheckoutId,
      expiraEm: pendente.expiraEm?.toISOString() ?? null,
      reaproveitado: true,
    }
  }
  if (pendente) {
    await db
      .update(checkoutsAssinatura)
      .set({ status: 'expirado', atualizadoEm: agora })
      .where(eq(checkoutsAssinatura.id, pendente.id))
  }

  const dadosPlano = dadosPlanoPagavel(planoId)
  const config = obterConfigAsaas()
  const referencia = `lr:${empresaId}:${planoId}:${randomBytes(12).toString('base64url')}`
  const nome = NOMES_PLANO[planoId]

  try {
    const checkout = await criarCheckoutAsaas({
      externalReference: referencia,
      billingTypes: config.billingTypes,
      valorReais: dadosPlano.valorReais,
      nomeItem: `LaudoRápido ${nome}`,
      descricaoItem: `Assinatura mensal do plano ${nome} do LaudoRápido`,
      nextDueDate: dataHoraAsaas(agora),
      successUrl: `${config.appUrl}/planos?billing=sucesso`,
      cancelUrl: `${config.appUrl}/planos?billing=cancelado`,
      expiredUrl: `${config.appUrl}/planos?billing=expirado`,
    })

    const expiraEm = new Date(agora.getTime() + 60 * 60 * 1000)
    const [linha] = await db
      .insert(checkoutsAssinatura)
      .values({
        empresaId,
        planoId,
        gateway: GATEWAY,
        gatewayCheckoutId: checkout.id,
        gatewayUrl: checkout.url,
        status: 'pendente',
        externalReference: referencia,
        valorCentavos: dadosPlano.valorCentavos,
        criadoPor: usuarioId ?? null,
        expiraEm,
      })
      .returning()

    return {
      url: checkout.url,
      checkoutId: checkout.id,
      expiraEm: linha.expiraEm?.toISOString() ?? expiraEm.toISOString(),
      reaproveitado: false,
    }
  } catch (erro) {
    if (erro instanceof ErroBilling) throw erro
    throw mapearErroGateway(erro)
  }
}

export async function cancelarAssinaturaPlano(empresaId: string): Promise<void> {
  const registro = await obterRegistroPlano(empresaId)
  if (!registro || !registro.gatewayAssinaturaId) {
    throw new ErroBilling(
      'SEM_ASSINATURA',
      404,
      'Não há assinatura ativa no provedor de pagamento para cancelar.',
    )
  }

  try {
    await removerAssinaturaAsaas(registro.gatewayAssinaturaId)
  } catch (erro) {
    // Se já foi removida no provedor, ainda assim encerramos localmente.
    if (!(erro instanceof ErroAsaas && erro.status === 404)) {
      throw mapearErroGateway(erro)
    }
  }

  await db
    .update(planosEmpresa)
    .set({
      status: 'cancelada',
      gatewayAssinaturaId: null,
      observacao: 'Assinatura cancelada pelo usuário',
      atualizadoEm: new Date(),
    })
    .where(eq(planosEmpresa.empresaId, empresaId))
}

/* ----------------------------- Webhook Asaas ----------------------------- */

type ObjetoAsaas = Record<string, unknown>

export type EventoAsaas = {
  id: string
  event: string
  dateCreated?: string
  checkout?: ObjetoAsaas
  payment?: ObjetoAsaas
  subscription?: ObjetoAsaas
}

type DadosEvento = {
  checkoutId: string | null
  assinaturaId: string | null
  pagamentoId: string | null
  externalReference: string | null
  clienteId: string | null
  valorCentavos: number | null
  vencimento: Date | null
  pagoEm: Date | null
}

type AlvoBilling = {
  empresaId: string
  planoId: PlanoPagavel | null
  checkout: CheckoutAssinatura | null
  registro: PlanoEmpresa | null
}

function objeto(valor: unknown): ObjetoAsaas | null {
  return valor && typeof valor === 'object' && !Array.isArray(valor)
    ? (valor as ObjetoAsaas)
    : null
}

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : null
}

function numero(valor: unknown): number | null {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor
  if (typeof valor === 'string' && valor.trim()) {
    const n = Number(valor.trim().replace(',', '.'))
    if (Number.isFinite(n)) return n
  }
  return null
}

function booleano(valor: unknown): boolean {
  return valor === true || valor === 'true'
}

function parseDataAsaas(valor: unknown): Date | null {
  const bruto = texto(valor)
  if (!bruto) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(bruto)) {
    const data = new Date(`${bruto}T12:00:00-03:00`)
    return Number.isNaN(data.getTime()) ? null : data
  }
  const normalizado = bruto.includes('T') ? bruto : bruto.replace(' ', 'T')
  const comFuso = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalizado)
    ? normalizado
    : `${normalizado}-03:00`
  const data = new Date(comFuso)
  return Number.isNaN(data.getTime()) ? null : data
}

function adicionarDias(data: Date, dias: number): Date {
  return new Date(data.getTime() + dias * 24 * 60 * 60 * 1000)
}

function maiorData(a: Date | null | undefined, b: Date | null | undefined): Date | null {
  if (!a) return b ?? null
  if (!b) return a
  return a.getTime() >= b.getTime() ? a : b
}

function extrairDados(evento: EventoAsaas): DadosEvento {
  const checkout = objeto(evento.checkout)
  const payment = objeto(evento.payment)
  const subscription = objeto(evento.subscription)

  const valor = numero(payment?.value) ?? numero(checkout?.value)
  const checkoutId = texto(checkout?.id)
  const assinaturaId =
    texto(subscription?.id) ??
    texto(payment?.subscription) ??
    (typeof checkout?.subscription === 'string' ? texto(checkout.subscription) : null)
  const pagamentoId = texto(payment?.id)
  const externalReference =
    texto(subscription?.externalReference) ??
    texto(payment?.externalReference) ??
    texto(checkout?.externalReference)
  const clienteId =
    texto(checkout?.customer) ?? texto(payment?.customer) ?? texto(subscription?.customer)
  const vencimento = parseDataAsaas(payment?.dueDate)
  const pagoEm =
    parseDataAsaas(payment?.confirmedDate) ??
    parseDataAsaas(payment?.paymentDate) ??
    parseDataAsaas(payment?.clientPaymentDate)

  return {
    checkoutId,
    assinaturaId,
    pagamentoId,
    externalReference,
    clienteId,
    valorCentavos: valor === null ? null : Math.round(valor * 100),
    vencimento,
    pagoEm,
  }
}

async function buscarCheckoutPorId(id: string): Promise<CheckoutAssinatura | null> {
  const [linha] = await db
    .select()
    .from(checkoutsAssinatura)
    .where(and(eq(checkoutsAssinatura.gateway, GATEWAY), eq(checkoutsAssinatura.gatewayCheckoutId, id)))
    .limit(1)
  return linha ?? null
}

async function buscarCheckoutPorReferencia(
  referencia: string,
): Promise<CheckoutAssinatura | null> {
  const [linha] = await db
    .select()
    .from(checkoutsAssinatura)
    .where(
      and(
        eq(checkoutsAssinatura.gateway, GATEWAY),
        eq(checkoutsAssinatura.externalReference, referencia),
      ),
    )
    .limit(1)
  return linha ?? null
}

/**
 * Resolve o tenant/plano do evento apenas por vínculos locais já existentes:
 * checkout pelo id, checkout pela referência externa que nós emitimos,
 * assinatura/pagamento/cliente já registrados. O externalReference do evento
 * nunca escolhe um tenant sozinho — só vale se corresponder a um checkout
 * local, senão um webhook válido poderia ativar o plano de qualquer empresa.
 */
async function resolverAlvo(dados: DadosEvento): Promise<AlvoBilling | null> {
  const checkoutPorId = dados.checkoutId ? await buscarCheckoutPorId(dados.checkoutId) : null
  const checkoutPorReferencia =
    !checkoutPorId && dados.externalReference
      ? await buscarCheckoutPorReferencia(dados.externalReference)
      : null
  const checkout = checkoutPorId ?? checkoutPorReferencia

  let registro: PlanoEmpresa | null = null
  if (checkout) {
    registro = await obterRegistroPlano(checkout.empresaId)
  } else if (dados.assinaturaId) {
    const [linha] = await db
      .select()
      .from(planosEmpresa)
      .where(eq(planosEmpresa.gatewayAssinaturaId, dados.assinaturaId))
      .limit(1)
    registro = linha ?? null
  }

  if (!checkout && !registro && dados.pagamentoId) {
    const [pagamento] = await db
      .select()
      .from(pagamentosBilling)
      .where(
        and(
          eq(pagamentosBilling.gateway, GATEWAY),
          eq(pagamentosBilling.gatewayPagamentoId, dados.pagamentoId),
        ),
      )
      .limit(1)
    if (pagamento) registro = await obterRegistroPlano(pagamento.empresaId)
  }

  if (!checkout && !registro && dados.clienteId) {
    const [linha] = await db
      .select()
      .from(planosEmpresa)
      .where(eq(planosEmpresa.gatewayClienteId, dados.clienteId))
      .orderBy(desc(planosEmpresa.atualizadoEm))
      .limit(1)
    registro = linha ?? null
  }

  const empresaFinal = checkout?.empresaId ?? registro?.empresaId ?? null
  if (!empresaFinal) return null

  const planoRegistro =
    registro && (registro.planoId === 'pro' || registro.planoId === 'equipe')
      ? registro.planoId
      : null

  return {
    empresaId: empresaFinal,
    planoId: (checkout?.planoId ?? planoRegistro) as PlanoPagavel | null,
    checkout,
    registro,
  }
}

async function ativarPlanoGateway(entrada: {
  empresaId: string
  planoId: PlanoPagavel
  clienteId?: string | null
  assinaturaId?: string | null
  periodoFim: Date
  valorCentavos: number
}): Promise<void> {
  const atual = await obterRegistroPlano(entrada.empresaId)
  // Um contrato Enterprise manual não é rebaixado por um evento de assinatura.
  if (
    atual &&
    atual.origem === 'manual' &&
    atual.planoId === 'empresas' &&
    atual.status === 'ativa'
  ) {
    return
  }

  const fim = maiorData(atual?.periodoFim ?? null, entrada.periodoFim)
  const valores = {
    empresaId: entrada.empresaId,
    planoId: entrada.planoId,
    status: 'ativa' as const,
    origem: 'gateway' as const,
    precoCentavos: entrada.valorCentavos,
    moeda: 'BRL',
    periodoFim: fim,
    gatewayClienteId: entrada.clienteId ?? atual?.gatewayClienteId ?? null,
    gatewayAssinaturaId: entrada.assinaturaId ?? atual?.gatewayAssinaturaId ?? null,
    observacao: 'Assinatura via Asaas',
    atualizadoEm: new Date(),
  }

  await db
    .insert(planosEmpresa)
    .values(valores)
    .onConflictDoUpdate({
      target: planosEmpresa.empresaId,
      set: {
        planoId: valores.planoId,
        status: valores.status,
        origem: valores.origem,
        precoCentavos: valores.precoCentavos,
        moeda: valores.moeda,
        periodoFim: valores.periodoFim,
        gatewayClienteId: valores.gatewayClienteId,
        gatewayAssinaturaId: valores.gatewayAssinaturaId,
        observacao: valores.observacao,
        atualizadoEm: valores.atualizadoEm,
      },
    })
}

async function registrarPagamento(
  dados: DadosEvento,
  alvo: AlvoBilling,
  planoId: PlanoPagavel,
  status: string,
): Promise<void> {
  if (!dados.pagamentoId) return
  const dadosPlano = dadosPlanoPagavel(planoId)
  await db
    .insert(pagamentosBilling)
    .values({
      gateway: GATEWAY,
      gatewayPagamentoId: dados.pagamentoId,
      empresaId: alvo.empresaId,
      planoId,
      gatewayAssinaturaId: dados.assinaturaId,
      status,
      valorCentavos: dados.valorCentavos ?? dadosPlano.valorCentavos,
      vencimentoEm: dados.vencimento,
      pagoEm: dados.pagoEm,
    })
    .onConflictDoUpdate({
      target: [pagamentosBilling.gateway, pagamentosBilling.gatewayPagamentoId],
      set: {
        status,
        gatewayAssinaturaId: dados.assinaturaId,
        valorCentavos: dados.valorCentavos ?? dadosPlano.valorCentavos,
        vencimentoEm: dados.vencimento,
        pagoEm: dados.pagoEm,
        atualizadoEm: new Date(),
      },
    })
}

type ResultadoProcessamento = {
  status: 'processado' | 'ignorado'
  empresaId?: string | null
  planoId?: string | null
  valorCentavos?: number | null
}

function validarValorEvento(
  dados: DadosEvento,
  esperadoCentavos: number,
): number {
  // Rejeita subpagamento (ex.: R$ 0,01), mas tolera acréscimos legítimos de
  // juros/encargos; a ativação e a auditoria usam sempre o valor canônico.
  if (dados.valorCentavos !== null && dados.valorCentavos < esperadoCentavos) {
    throw new ErroBilling(
      'VALOR_DIVERGENTE',
      400,
      'Valor do evento é menor que o checkout/plano.',
    )
  }
  return esperadoCentavos
}

async function executarEvento(evento: EventoAsaas): Promise<ResultadoProcessamento> {
  const dados = extrairDados(evento)
  const alvo = await resolverAlvo(dados)
  const agora = new Date()

  if (evento.event === 'CHECKOUT_CREATED') {
    return { status: 'ignorado', empresaId: alvo?.empresaId ?? null, planoId: alvo?.planoId }
  }

  if (evento.event === 'CHECKOUT_CANCELED' || evento.event === 'CHECKOUT_EXPIRED') {
    if (!dados.checkoutId) return { status: 'ignorado' }
    const novoStatus = evento.event === 'CHECKOUT_CANCELED' ? 'cancelado' : 'expirado'
    const [atualizado] = await db
      .update(checkoutsAssinatura)
      .set({ status: novoStatus, atualizadoEm: agora })
      .where(
        and(
          eq(checkoutsAssinatura.gateway, GATEWAY),
          eq(checkoutsAssinatura.gatewayCheckoutId, dados.checkoutId),
          eq(checkoutsAssinatura.status, 'pendente'),
        ),
      )
      .returning({ empresaId: checkoutsAssinatura.empresaId, planoId: checkoutsAssinatura.planoId })
    return { status: 'processado', empresaId: atualizado?.empresaId, planoId: atualizado?.planoId }
  }

  if (evento.event === 'CHECKOUT_PAID') {
    const checkout = dados.checkoutId ? await buscarCheckoutPorId(dados.checkoutId) : null
    const planoId = checkout?.planoId ?? alvo?.planoId ?? null
    const empresaId = checkout?.empresaId ?? alvo?.empresaId ?? null
    if (!checkout || !empresaId || !planoId || !ehPlanoPagavel(planoId)) {
      return { status: 'ignorado' }
    }
    const dadosPlano = dadosPlanoPagavel(planoId)
    const valorCanonico = checkout.valorCentavos || dadosPlano.valorCentavos
    const valorCentavos = validarValorEvento(dados, valorCanonico)
    await db
      .update(checkoutsAssinatura)
      .set({ status: 'pago', pagoEm: agora, atualizadoEm: agora })
      .where(eq(checkoutsAssinatura.id, checkout.id))
    await ativarPlanoGateway({
      empresaId,
      planoId,
      clienteId: dados.clienteId,
      assinaturaId: dados.assinaturaId,
      periodoFim: adicionarDias(agora, 30),
      valorCentavos,
    })
    return { status: 'processado', empresaId, planoId, valorCentavos }
  }

  if (evento.event === 'PAYMENT_CONFIRMED' || evento.event === 'PAYMENT_RECEIVED') {
    if (!alvo || !alvo.planoId) return { status: 'ignorado', empresaId: alvo?.empresaId }
    const planoId = alvo.planoId
    const statusPagamento = evento.event === 'PAYMENT_RECEIVED' ? 'recebido' : 'confirmado'
    const dadosPlano = dadosPlanoPagavel(planoId)
    const valorEsperado = alvo.checkout?.valorCentavos || dadosPlano.valorCentavos
    const valorCentavos = validarValorEvento(dados, valorEsperado)
    await registrarPagamento(dados, alvo, planoId, statusPagamento)
    const base = dados.vencimento && dados.vencimento.getTime() > agora.getTime()
      ? dados.vencimento
      : agora
    await ativarPlanoGateway({
      empresaId: alvo.empresaId,
      planoId,
      clienteId: dados.clienteId,
      assinaturaId: dados.assinaturaId,
      periodoFim: adicionarDias(base, 30),
      valorCentavos,
    })
    if (alvo.checkout) {
      await db
        .update(checkoutsAssinatura)
        .set({ status: 'pago', pagoEm: dados.pagoEm ?? agora, atualizadoEm: agora })
        .where(
          and(
            eq(checkoutsAssinatura.id, alvo.checkout.id),
            eq(checkoutsAssinatura.status, 'pendente'),
          ),
        )
    }
    return { status: 'processado', empresaId: alvo.empresaId, planoId, valorCentavos }
  }

  if (evento.event === 'PAYMENT_OVERDUE') {
    if (!alvo) return { status: 'ignorado' }
    if (dados.pagamentoId && alvo.planoId) {
      await registrarPagamento(dados, alvo, alvo.planoId, 'vencido')
    }
    if (alvo.registro && alvo.registro.planoId !== 'gratuito') {
      await db
        .update(planosEmpresa)
        .set({ status: 'inadimplente', observacao: 'Pagamento vencido no Asaas', atualizadoEm: agora })
        .where(eq(planosEmpresa.empresaId, alvo.empresaId))
    }
    return { status: 'processado', empresaId: alvo.empresaId, planoId: alvo.planoId }
  }

  if (
    evento.event === 'PAYMENT_REFUNDED' ||
    evento.event === 'PAYMENT_PARTIALLY_REFUNDED' ||
    evento.event === 'PAYMENT_CHARGEBACK_REQUESTED'
  ) {
    if (!alvo) return { status: 'ignorado' }
    if (dados.pagamentoId && alvo.planoId) {
      await registrarPagamento(dados, alvo, alvo.planoId, 'estornado')
    }
    if (alvo.registro && alvo.registro.planoId !== 'gratuito') {
      await db
        .update(planosEmpresa)
        .set({ status: 'cancelada', observacao: 'Pagamento estornado/contestado no Asaas', atualizadoEm: agora })
        .where(eq(planosEmpresa.empresaId, alvo.empresaId))
    }
    return { status: 'processado', empresaId: alvo.empresaId, planoId: alvo.planoId }
  }

  if (evento.event === 'SUBSCRIPTION_CREATED' || evento.event === 'SUBSCRIPTION_UPDATED') {
    if (!alvo) return { status: 'ignorado' }
    const sub = objeto(evento.subscription)
    const statusSub = texto(sub?.status)
    const inativa =
      booleano(sub?.deleted) ||
      (statusSub !== null && !['ACTIVE', 'TRIAL'].includes(statusSub.toUpperCase()))
    if (alvo.registro) {
      await db
        .update(planosEmpresa)
        .set({
          gatewayAssinaturaId: dados.assinaturaId ?? alvo.registro.gatewayAssinaturaId,
          gatewayClienteId: dados.clienteId ?? alvo.registro.gatewayClienteId,
          ...(inativa && alvo.registro.planoId !== 'gratuito'
            ? { status: 'cancelada' as const, observacao: 'Assinatura inativada no Asaas' }
            : {}),
          atualizadoEm: agora,
        })
        .where(eq(planosEmpresa.empresaId, alvo.empresaId))
    }
    return { status: 'processado', empresaId: alvo.empresaId, planoId: alvo.planoId }
  }

  if (evento.event === 'SUBSCRIPTION_INACTIVATED' || evento.event === 'SUBSCRIPTION_DELETED') {
    if (!alvo) return { status: 'ignorado' }
    if (alvo.registro && alvo.registro.planoId !== 'gratuito') {
      await db
        .update(planosEmpresa)
        .set({
          status: 'cancelada',
          gatewayAssinaturaId: null,
          observacao: 'Assinatura encerrada no Asaas',
          atualizadoEm: agora,
        })
        .where(eq(planosEmpresa.empresaId, alvo.empresaId))
    }
    return { status: 'processado', empresaId: alvo.empresaId, planoId: alvo.planoId }
  }

  return { status: 'ignorado', empresaId: alvo?.empresaId ?? null, planoId: alvo?.planoId ?? null }
}

export async function processarEventoAsaas(evento: EventoAsaas): Promise<{
  status: 'processado' | 'ignorado' | 'duplicado'
}> {
  if (!evento.id?.trim() || !evento.event?.trim()) {
    throw new ErroBilling('EVENTO_INVALIDO', 400, 'Evento do Asaas inválido.')
  }

  let linha: EventoBilling | null = null
  const [inserido] = await db
    .insert(eventosBilling)
    .values({ gateway: GATEWAY, gatewayEventoId: evento.id, tipo: evento.event })
    .onConflictDoNothing({ target: [eventosBilling.gateway, eventosBilling.gatewayEventoId] })
    .returning()
  linha = inserido ?? null

  if (!linha) {
    const [existente] = await db
      .select()
      .from(eventosBilling)
      .where(
        and(eq(eventosBilling.gateway, GATEWAY), eq(eventosBilling.gatewayEventoId, evento.id)),
      )
      .limit(1)
    if (!existente) {
      throw new ErroBilling('EVENTO_ERRO', 500, 'Não foi possível registrar o evento.')
    }
    if (existente.status === 'processado' || existente.status === 'ignorado') {
      return { status: 'duplicado' }
    }
    linha = existente
    await db
      .update(eventosBilling)
      .set({ status: 'recebido', erro: null, processadoEm: null })
      .where(eq(eventosBilling.id, existente.id))
  }

  const dados = extrairDados(evento)
  try {
    const resultado = await executarEvento(evento)
    await db
      .update(eventosBilling)
      .set({
        status: resultado.status,
        empresaId: resultado.empresaId ?? null,
        planoId: resultado.planoId ?? null,
        gatewayCheckoutId: dados.checkoutId,
        gatewayAssinaturaId: dados.assinaturaId,
        gatewayPagamentoId: dados.pagamentoId,
        valorCentavos: resultado.valorCentavos ?? dados.valorCentavos,
        erro: null,
        processadoEm: new Date(),
      })
      .where(eq(eventosBilling.id, linha.id))
    return { status: resultado.status }
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message.slice(0, 300) : 'Erro desconhecido.'
    await db
      .update(eventosBilling)
      .set({ status: 'erro', erro: mensagem, processadoEm: new Date() })
      .where(eq(eventosBilling.id, linha.id))
      .catch(() => undefined)
    throw erro
  }
}

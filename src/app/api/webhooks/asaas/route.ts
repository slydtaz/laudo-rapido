import { timingSafeEqual } from 'node:crypto'

import { segredoWebhookAsaas } from '@/lib/billing/config'
import { ErroBilling, processarEventoAsaas, type EventoAsaas } from '@/lib/billing/servico'

function tokenValido(recebido: string, esperado: string): boolean {
  const a = Buffer.from(recebido)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Webhook do Asaas. Autenticação pelo cabeçalho `asaas-access-token`
 * configurado no painel do gateway (não é a API Key). Sem segredo, falha
 * fechado. A idempotência fica em `eventos_billing` pelo id do evento.
 */
export async function POST(req: Request) {
  const segredo = segredoWebhookAsaas()
  if (!segredo) {
    return Response.json({ erro: 'Webhook não configurado.' }, { status: 503 })
  }
  const recebido = req.headers.get('asaas-access-token') ?? ''
  if (!tokenValido(recebido, segredo)) {
    return Response.json({ erro: 'Não autorizado.' }, { status: 401 })
  }

  const tamanho = Number(req.headers.get('content-length') ?? '0')
  if (Number.isFinite(tamanho) && tamanho > 200_000) {
    return Response.json({ erro: 'Evento grande demais.' }, { status: 413 })
  }

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo inválido.' }, { status: 400 })
  }
  if (
    !corpo ||
    typeof corpo !== 'object' ||
    typeof (corpo as { id?: unknown }).id !== 'string' ||
    typeof (corpo as { event?: unknown }).event !== 'string'
  ) {
    return Response.json({ erro: 'Evento inválido.' }, { status: 400 })
  }

  try {
    const resultado = await processarEventoAsaas(corpo as EventoAsaas)
    return Response.json(
      { ok: true, ...resultado },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (erro) {
    if (erro instanceof ErroBilling && erro.status === 400) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    console.error('Falha ao processar webhook Asaas:', erro instanceof Error ? erro.message : erro)
    return Response.json({ erro: 'Falha ao processar evento.' }, { status: 500 })
  }
}

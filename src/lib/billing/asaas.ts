import { obterConfigAsaas, type ConfigAsaas } from './config'

export class ErroAsaas extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem)
    this.name = 'ErroAsaas'
  }
}

type RespostaErroAsaas = {
  errors?: Array<{ description?: string; code?: string }>
  message?: string
}

async function requisitar<T>(
  config: ConfigAsaas,
  caminho: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const url = `${config.apiUrl}${caminho.startsWith('/') ? caminho : `/${caminho}`}`
  let resposta: Response
  try {
    resposta = await fetch(url, {
      method: init.method ?? 'GET',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        access_token: config.apiKey,
        'user-agent': 'LaudoRapido/1.0',
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      signal: AbortSignal.timeout(12000),
    })
  } catch (erro) {
    throw new ErroAsaas(
      0,
      erro instanceof Error ? `Falha de rede com o Asaas: ${erro.message}` : 'Falha de rede com o Asaas.',
    )
  }

  const texto = await resposta.text().catch(() => '')
  let dados: unknown = null
  if (texto) {
    try {
      dados = JSON.parse(texto)
    } catch {
      dados = null
    }
  }

  if (!resposta.ok) {
    const corpo = (dados ?? {}) as RespostaErroAsaas
    const detalhe =
      corpo.errors?.find((item) => typeof item.description === 'string')?.description ||
      corpo.message ||
      `Asaas respondeu ${resposta.status}.`
    throw new ErroAsaas(resposta.status, detalhe.slice(0, 300))
  }

  return (dados ?? {}) as T
}

export type RespostaCheckoutAsaas = {
  id?: string
  link?: string | null
  status?: string
}

export type EntradaCheckoutAsaas = {
  externalReference: string
  billingTypes: string[]
  valorReais: number
  nomeItem: string
  descricaoItem: string
  nextDueDate: string
  successUrl: string
  cancelUrl: string
  expiredUrl: string
}

/** Cria um Checkout hospedado com assinatura recorrente mensal. */
export async function criarCheckoutAsaas(
  entrada: EntradaCheckoutAsaas,
): Promise<{ id: string; url: string }> {
  const config = obterConfigAsaas()
  const resposta = await requisitar<RespostaCheckoutAsaas>(config, '/checkouts', {
    method: 'POST',
    body: {
      billingTypes: entrada.billingTypes,
      chargeTypes: ['RECURRENT'],
      minutesToExpire: 60,
      externalReference: entrada.externalReference,
      callback: {
        successUrl: entrada.successUrl,
        cancelUrl: entrada.cancelUrl,
        expiredUrl: entrada.expiredUrl,
      },
      items: [
        {
          name: entrada.nomeItem,
          description: entrada.descricaoItem,
          quantity: 1,
          value: entrada.valorReais,
        },
      ],
      subscription: {
        cycle: 'MONTHLY',
        nextDueDate: entrada.nextDueDate,
      },
    },
  })

  if (!resposta || typeof resposta.id !== 'string' || !resposta.id.trim()) {
    throw new ErroAsaas(502, 'Asaas não retornou o identificador do checkout.')
  }
  const id = resposta.id.trim()
  const url =
    typeof resposta.link === 'string' && /^https:\/\//i.test(resposta.link)
      ? resposta.link
      : `${config.checkoutBaseUrl}?id=${encodeURIComponent(id)}`
  return { id, url }
}

/** Remove a assinatura no Asaas (para de gerar cobranças futuras). */
export async function removerAssinaturaAsaas(assinaturaId: string): Promise<void> {
  const config = obterConfigAsaas()
  await requisitar<unknown>(config, `/subscriptions/${encodeURIComponent(assinaturaId)}`, {
    method: 'DELETE',
  })
}

/** Formata a data no fuso de Brasília no padrão aceito pelo Asaas. */
export function dataHoraAsaas(agora = new Date()): string {
  const partes = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(agora)
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((parte) => parte.type === tipo)?.value ?? '00'
  return `${valor('year')}-${valor('month')}-${valor('day')} ${valor('hour')}:${valor('minute')}:${valor('second')}`
}

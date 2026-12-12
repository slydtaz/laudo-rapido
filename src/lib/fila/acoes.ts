'use client'

export type MetodoFila = 'POST' | 'PATCH' | 'DELETE'

export type AcaoFila = {
  id: string
  url: string
  method: MetodoFila
  body?: unknown
  headers?: Record<string, string>
  criadoEm: number
  tentativas: number
}

const CHAVE = 'laudo-rapido:fila-acoes:v1'
const MAX_TENTATIVAS = 5
let processando: Promise<{ enviadas: number; restantes: number }> | null = null

function ler(): AcaoFila[] {
  if (typeof window === 'undefined') return []
  try {
    const bruto = window.localStorage.getItem(CHAVE)
    if (!bruto) return []
    const dados: unknown = JSON.parse(bruto)
    if (!Array.isArray(dados)) return []
    return dados.filter(
      (item): item is AcaoFila =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as AcaoFila).id === 'string' &&
        typeof (item as AcaoFila).url === 'string' &&
        typeof (item as AcaoFila).method === 'string',
    )
  } catch {
    return []
  }
}

function salvar(acoes: AcaoFila[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(acoes))
  } catch {
    // Armazenamento indisponível: a ação vale só nesta sessão.
  }
  window.dispatchEvent(new CustomEvent('fila:alterada'))
}

export function tamanhoFila(): number {
  return ler().length
}

export function enfileirarAcao(acao: {
  id: string
  url: string
  method: MetodoFila
  body?: unknown
  headers?: Record<string, string>
}): void {
  const atual = ler()
  if (atual.some((item) => item.id === acao.id)) return
  salvar([...atual, { ...acao, criadoEm: Date.now(), tentativas: 0 }])
}

/**
 * Envia a fila em ordem. 2xx remove a ação; 4xx remove e avisa a UI; erro de
 * rede/5xx mantém para a próxima tentativa (até 5). O `id` é a chave de
 * idempotência enviada ao servidor nas ações que a suportam.
 */
export function processarFila(): Promise<{ enviadas: number; restantes: number }> {
  if (processando) return processando

  processando = (async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { enviadas: 0, restantes: ler().length }
    }

    const acoes = ler()
    const manter: AcaoFila[] = []
    let enviadas = 0

    for (const acao of acoes) {
      try {
        const resposta = await fetch(acao.url, {
          method: acao.method,
          headers: {
            ...(acao.body !== undefined ? { 'content-type': 'application/json' } : {}),
            ...acao.headers,
          },
          body: acao.body !== undefined ? JSON.stringify(acao.body) : undefined,
        })

        if (resposta.ok) {
          enviadas++
          window.dispatchEvent(new CustomEvent('fila:sucesso', { detail: { id: acao.id } }))
          continue
        }

        if (resposta.status >= 400 && resposta.status < 500) {
          window.dispatchEvent(
            new CustomEvent('fila:erro', {
              detail: { id: acao.id, status: resposta.status },
            }),
          )
          continue
        }

        manter.push({ ...acao, tentativas: acao.tentativas + 1 })
      } catch {
        manter.push({ ...acao, tentativas: acao.tentativas + 1 })
      }
    }

    salvar(manter.filter((acao) => acao.tentativas < MAX_TENTATIVAS))
    return { enviadas, restantes: manter.length }
  })().finally(() => {
    processando = null
  })

  return processando
}

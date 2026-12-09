import { listarEmailsPendentes, marcarEmailEnviado, marcarEmailFalha } from './outbox'

export type ResultadoDespacho = {
  enviados: number
  falhas: number
  ignorado: boolean
}

function primeiroLink(texto: string): string {
  const links = texto.match(/https?:\/\/[^\s]+/g) ?? []
  return (
    links.find((link) => /\/(convite|verificar-email|redefinir-senha)\b/.test(link)) ??
    links[0] ??
    ''
  )
}

/**
 * Consome o outbox e entrega os e-mails ao webhook configurado. Sem
 * `EMAIL_WEBHOOK_URL` o lote é ignorado (os registros continuam pendentes).
 * O worker pode rodar por cron/script; a aplicação nunca bloqueia no provedor.
 */
export async function despacharPendentes(limite = 20): Promise<ResultadoDespacho> {
  const webhook = process.env.EMAIL_WEBHOOK_URL
  if (!webhook) return { enviados: 0, falhas: 0, ignorado: true }

  const pendentes = await listarEmailsPendentes(limite)
  let enviados = 0
  let falhas = 0

  for (const email of pendentes) {
    try {
      const resposta = await fetch(webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          para: email.destinatario,
          assunto: email.assunto,
          corpo: email.corpo,
          texto: email.corpo,
          link: primeiroLink(email.corpo),
          tipo: email.tipo,
        }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!resposta.ok) throw new Error(`Webhook respondeu ${resposta.status}.`)
      await marcarEmailEnviado(email.id)
      enviados += 1
    } catch (erro) {
      await marcarEmailFalha(
        email.id,
        erro instanceof Error ? erro.message : 'Falha desconhecida no envio.',
      )
      falhas += 1
    }
  }

  return { enviados, falhas, ignorado: false }
}

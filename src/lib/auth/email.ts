import type { TipoToken } from './tokens'
import { enfileirarEmail } from '../email/outbox'

export type LinkEmail = { tipo: TipoToken; token: string; codigo: string; email: string }

export type ResultadoEnvio =
  | { modo: 'demo'; link: string; token: string; codigo: string }
  | { modo: 'webhook' }
  | { modo: 'silencioso' }

const ASSUNTOS: Record<TipoToken, string> = {
  verificar_email: 'Confirme seu e-mail no LaudoRápido',
  redefinir_senha: 'Redefina sua senha no LaudoRápido',
}

const TITULOS: Record<TipoToken, string> = {
  verificar_email: 'Confirme seu e-mail',
  redefinir_senha: 'Redefina sua senha',
}

const ACOES: Record<TipoToken, string> = {
  verificar_email: 'Verificar e-mail',
  redefinir_senha: 'Criar nova senha',
}

const TEXTOS: Record<TipoToken, string> = {
  verificar_email:
    'Use o botão abaixo para confirmar seu e-mail e liberar o acesso ao LaudoRápido.',
  redefinir_senha:
    'Use o botão abaixo para criar uma nova senha. O link expira em 30 minutos.',
}

export type LinkDemo = {
  tipo: TipoToken
  email: string
  link: string
  token: string
  codigo: string
  assunto: string
  html: string
  texto: string
  emitidoEm: string
}

/**
 * Caixa de entrada do modo demo: somente em memória e somente fora de produção.
 * Não recebe e-mail como parâmetro, então não revela se a conta existe.
 */
type GlobalComCaixa = typeof globalThis & { __laudoRapidoCaixaDemo?: LinkDemo[] }

function caixaDemo(): LinkDemo[] {
  const global = globalThis as GlobalComCaixa
  global.__laudoRapidoCaixaDemo ??= []
  return global.__laudoRapidoCaixaDemo
}

export function listarLinksDemo(email?: string): LinkDemo[] {
  const todos = caixaDemo().slice(-10).reverse()
  if (!email) return todos
  const filtro = email.trim().toLowerCase()
  return todos.filter((item) => item.email.toLowerCase() === filtro)
}

export function montarLink(tipo: TipoToken, token: string): string {
  const caminho = tipo === 'verificar_email' ? 'verificar-email' : 'redefinir-senha'
  return `/${caminho}?token=${encodeURIComponent(token)}`
}

/**
 * Origem pública usada no link do e-mail. Em produção, a Vercel informa o
 * domínio; localmente, APP_URL permite apontar para a porta em uso.
 */
export function origemPublica(): string {
  const configurada = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL
  if (configurada) return configurada.replace(/\/$/, '')

  const vercel =
    process.env.VERCEL_BRANCH_URL ??
    process.env.VERCEL_URL ??
    process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (vercel) {
    return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/$/, '')}`
  }

  return 'http://localhost:3000'
}

export function montarLinkAbsoluto(tipo: TipoToken, token: string): string {
  return `${origemPublica()}${montarLink(tipo, token)}`
}

function escaparHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * E-mail transacional em HTML inline, compatível com clientes de e-mail.
 * O código aparece em destaque para quem prefere digitá-lo na tela.
 */
export function montarHtmlEmail(input: {
  tipo: TipoToken
  link: string
  codigo: string
  email: string
}): string {
  const titulo = TITULOS[input.tipo]
  const acao = ACOES[input.tipo]
  const texto = TEXTOS[input.tipo]
  const link = escaparHtml(input.link)
  const codigo = escaparHtml(input.codigo)
  const email = escaparHtml(input.email)

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escaparHtml(titulo)}</title>
  </head>
  <body style="margin:0;padding:0;background:#F7F4FB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1B1526;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4FB;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#FFFFFF;border:1px solid #E5DDF2;border-radius:18px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px;background:#2E1065;color:#FFFFFF;">
                <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;opacity:.78;">LaudoRápido</div>
                <div style="font-size:24px;font-weight:800;letter-spacing:-.5px;margin-top:6px;">${escaparHtml(titulo)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#4B3D63;">Olá! ${escaparHtml(texto)}</p>
                <p style="margin:0 0 22px;font-size:12px;line-height:1.6;color:#6B5B8A;">Este endereço foi usado em ${email}.</p>
                <a href="${link}" style="display:inline-block;background:#1E40AF;color:#FFFFFF;text-decoration:none;padding:14px 22px;border-radius:10px;font-size:14px;font-weight:700;">${escaparHtml(acao)}</a>
                <div style="margin-top:26px;padding:18px;border:1px dashed #C4B5FD;border-radius:14px;background:#F7F4FB;text-align:center;">
                  <div style="font-size:10px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:#6B5B8A;">Ou use o código</div>
                  <div style="margin-top:8px;font-size:34px;font-weight:800;letter-spacing:10px;color:#2E1065;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;">${codigo}</div>
                  <div style="margin-top:8px;font-size:11px;line-height:1.5;color:#6B5B8A;">Copie o código e cole na tela de verificação. Ele expira em 15 minutos.</div>
                </div>
                <p style="margin:24px 0 0;font-size:11px;line-height:1.6;color:#8A7AA6;">Se você não solicitou esta mensagem, ignore este e-mail. Nenhuma senha foi alterada.</p>
              </td>
            </tr>
          </table>
          <p style="margin:16px 0 0;font-size:10px;line-height:1.5;color:#8A7AA6;">LaudoRápido · laudos de visita técnica com segurança.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

function montarTexto(input: {
  tipo: TipoToken
  link: string
  codigo: string
  email: string
}): string {
  return [
    TITULOS[input.tipo],
    '',
    TEXTOS[input.tipo],
    `Endereço: ${input.email}`,
    '',
    `Link: ${input.link}`,
    `Código: ${input.codigo} (válido por 15 minutos)`,
    '',
    'Se você não solicitou esta mensagem, ignore este e-mail.',
  ].join('\n')
}

async function postarWebhook(
  webhook: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  for (let tentativa = 0; tentativa < 3; tentativa += 1) {
    try {
      const resposta = await fetch(webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      })
      if (resposta.ok) return true
    } catch {
      // timeout/erro de rede: tenta novamente antes de cair no outbox.
    }
  }
  return false
}

/**
 * Entrega o link ao destinatário. Nunca registra token em log: em modo demo o
 * token volta na resposta para a tela mostrar; em produção segue dentro do link
 * enviado ao webhook, sem campo próprio.
 */
export async function enviarLink(link: LinkEmail): Promise<ResultadoEnvio> {
  const url = montarLinkAbsoluto(link.tipo, link.token)
  const assunto = ASSUNTOS[link.tipo]
  const html = montarHtmlEmail({ tipo: link.tipo, link: url, codigo: link.codigo, email: link.email })
  const texto = montarTexto({ tipo: link.tipo, link: url, codigo: link.codigo, email: link.email })
  const webhook = process.env.EMAIL_WEBHOOK_URL

  if (webhook) {
    const entregue = await postarWebhook(webhook, {
      para: link.email,
      assunto,
      link: url,
      codigo: link.codigo,
      html,
      texto,
    })
    if (entregue) return { modo: 'webhook' }

    // Fallback persistente: o cron/worker tenta de novo sem bloquear a resposta.
    try {
      await enfileirarEmail({
        destinatario: link.email,
        assunto,
        corpo: texto,
        tipo: `auth_${link.tipo}`,
      })
    } catch {
      // Banco indisponível não pode derrubar o fluxo de autenticação.
    }
    return { modo: 'silencioso' }
  }

  if (process.env.NODE_ENV !== 'production') {
    const caixa = caixaDemo()
    caixa.push({
      tipo: link.tipo,
      email: link.email,
      link: url,
      token: link.token,
      codigo: link.codigo,
      assunto,
      html,
      texto,
      emitidoEm: new Date().toISOString(),
    })
    if (caixa.length > 50) {
      caixa.shift()
    }
    return { modo: 'demo', link: url, token: link.token, codigo: link.codigo }
  }

  return { modo: 'silencioso' }
}

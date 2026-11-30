import type { TipoToken } from './tokens'

export type LinkEmail = { tipo: TipoToken; token: string; email: string }

export type ResultadoEnvio =
  | { modo: 'demo'; link: string; token: string }
  | { modo: 'webhook' }
  | { modo: 'silencioso' }

const ASSUNTOS: Record<TipoToken, string> = {
  verificar_email: 'Verifique seu e-mail',
  redefinir_senha: 'Redefinição de senha',
}

export type LinkDemo = {
  tipo: TipoToken
  email: string
  link: string
  token: string
  emitidoEm: string
}

/**
 * Caixa de entrada do modo demo: somente em memória e somente fora de produção.
 * Não recebe e-mail como parâmetro, então não revela se uma conta existe.
 */
type GlobalComCaixa = typeof globalThis & { __laudoRapidoCaixaDemo?: LinkDemo[] }

/**
 * Cada route handler compilado pelo Next.js em dev pode carregar sua própria
 * instância deste módulo. Guardar a caixa no `globalThis` mantém um único
 * buffer por processo, então um link emitido por uma rota aparece na listagem.
 */
function caixaDemo(): LinkDemo[] {
  const global = globalThis as GlobalComCaixa
  global.__laudoRapidoCaixaDemo ??= []
  return global.__laudoRapidoCaixaDemo
}

export function listarLinksDemo(): LinkDemo[] {
  return caixaDemo().slice(-10).reverse()
}

export function montarLink(tipo: TipoToken, token: string): string {
  const caminho = tipo === 'verificar_email' ? 'verificar-email' : 'redefinir-senha'
  return `/${caminho}?token=${encodeURIComponent(token)}`
}

/**
 * Entrega o link ao destinatário. Nunca registra token em log: em modo demo o
 * token volta na resposta para a tela mostrar; em produção segue dentro do link
 * enviado ao webhook, sem campo próprio.
 */
export async function enviarLink(link: LinkEmail): Promise<ResultadoEnvio> {
  const url = montarLink(link.tipo, link.token)
  const webhook = process.env.EMAIL_WEBHOOK_URL

  if (webhook) {
    try {
      const resposta = await fetch(webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          para: link.email,
          assunto: ASSUNTOS[link.tipo],
          link: url,
        }),
      })
      if (resposta.ok) {
        return { modo: 'webhook' }
      }
    } catch {
      // Falha de entrega não revela se a conta existe.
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
      emitidoEm: new Date().toISOString(),
    })
    if (caixa.length > 50) {
      caixa.shift()
    }
    return { modo: 'demo', link: url, token: link.token }
  }

  return { modo: 'silencioso' }
}


export type EventoSeguranca =
  | 'autenticador_ativado'
  | 'autenticador_desativado'
  | 'codigo_recuperacao_usado'
  | 'senha_alterada'
  | 'senha_redefinida'

const AVISOS_SEGURANCA: Record<EventoSeguranca, { assunto: string; mensagem: string }> = {
  autenticador_ativado: {
    assunto: 'Autenticador ativado na sua conta LaudoRápido',
    mensagem: 'A verificação em duas etapas foi ativada. Se você não fez essa alteração, troque sua senha e revise as sessões da conta.',
  },
  autenticador_desativado: {
    assunto: 'Autenticador desativado na sua conta LaudoRápido',
    mensagem: 'A verificação em duas etapas foi desativada. Se você não fez essa alteração, troque sua senha e revise as sessões da conta.',
  },
  codigo_recuperacao_usado: {
    assunto: 'Código de recuperação usado na sua conta LaudoRápido',
    mensagem: 'Um código de recuperação de uso único foi utilizado. Confira os acessos recentes e gere novos códigos se necessário.',
  },
  senha_alterada: {
    assunto: 'Senha alterada na sua conta LaudoRápido',
    mensagem: 'A senha da sua conta foi alterada. Se você não reconhece essa ação, solicite uma redefinição e revise os acessos.',
  },
  senha_redefinida: {
    assunto: 'Senha redefinida na sua conta LaudoRápido',
    mensagem: 'A senha da sua conta foi redefinida. Se você não reconhece essa ação, entre em contato com o suporte e revise os acessos.',
  },
}

/**
 * Envia apenas um aviso de atividade. Nunca inclui senha, segredo TOTP,
 * token de desafio ou código de recuperação no payload do webhook.
 * Falha de e-mail não desfaz uma operação de segurança já confirmada.
 */
export async function enviarAvisoSeguranca(
  email: string,
  evento: EventoSeguranca,
): Promise<boolean> {
  const webhook = process.env.EMAIL_WEBHOOK_URL
  if (!webhook) return false

  const aviso = AVISOS_SEGURANCA[evento]
  const baseUrl = process.env.APP_URL || 'https://laudo-rapido.vercel.app'
  let link: string
  try {
    const origem = new URL(baseUrl)
    if (origem.protocol !== 'https:' && process.env.NODE_ENV === 'production') return false
    link = new URL('/conta', origem).toString()
  } catch {
    return false
  }

  try {
    const resposta = await fetch(webhook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        para: email,
        assunto: aviso.assunto,
        mensagem: aviso.mensagem,
        evento,
        link,
      }),
      signal: AbortSignal.timeout(5_000),
    })
    return resposta.ok
  } catch {
    return false
  }
}

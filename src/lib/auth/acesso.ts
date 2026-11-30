import { sql } from 'drizzle-orm'

import { db } from '../db/client'
import { usuarios } from '../db/schema'
import { ERRO_SESSAO } from '../visita/acesso'
import { emailPermitido } from './allowlist'
import { lerSessao, type Sessao } from './session'

export { emailPermitido }

/** Identidade autorizada: sessão válida vinculada ao usuário e tenant atuais. */
export type Acesso = { usuarioId: string; empresaId: string; email: string }

/** Resposta padrão para sessão válida com e-mail fora da allowlist. */
export const ERRO_ACESSO = { erro: 'Aplicativo em desenvolvimento.' }

const METODOS_COM_MUTACAO = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * Defesa CSRF para rotas autenticadas por cookie. Browsers modernos enviam
 * Origin em mutações fetch/form; quando enviado, precisa ser exatamente a
 * origem da aplicação. Também recusamos o Fetch Metadata "cross-site".
 *
 * Origin ausente continua aceito para clientes nativos/integrações antigas,
 * que não usam cookies automaticamente como um browser.
 */
export function origemDeMutacaoNaoConfiavel(req: Request): boolean {
  if (!METODOS_COM_MUTACAO.has(req.method.toUpperCase())) return false

  if (req.headers.get('sec-fetch-site')?.toLowerCase() === 'cross-site') {
    return true
  }

  const origin = req.headers.get('origin')
  if (!origin) return false

  try {
    return origin === 'null' || new URL(origin).origin !== new URL(req.url).origin
  } catch {
    return true
  }
}

async function acessoDaSessao(sessao: Sessao): Promise<Acesso | null> {
  // A sessão guarda `usuarioId` como texto; `usuarios.id` é uuid.
  // O tenant retornado precisa ser o tenant atual do usuário no banco.
  // Não confiamos no empresaId armazenado na sessão como autoridade permanente.
  const [usuario] = await db
    .select({ email: usuarios.email, empresaId: usuarios.empresaId })
    .from(usuarios)
    .where(sql`${usuarios.id}::text = ${sessao.usuarioId}`)
    .limit(1)

  const email = usuario?.email
  if (
    !email ||
    !emailPermitido(email) ||
    !usuario ||
    usuario.empresaId !== sessao.empresaId
  ) {
    return null
  }

  return { usuarioId: sessao.usuarioId, empresaId: usuario.empresaId, email }
}

/** Gate server-side único: sessão válida + allowlist + vínculo tenant/usuário. */
export async function exigirAcesso(req: Request): Promise<Acesso | null> {
  const sessao = await lerSessao(req)
  if (!sessao) {
    return null
  }
  return acessoDaSessao(sessao)
}

/**
 * Variante para rotas: 401 para sessão inválida e 403 para e-mail não
 * permitido ou vínculo tenant inconsistente (inclusive sem EMAIL_PERMITIDO).
 * Consumidores usam 'resposta' in resultado como discriminante.
 */
export async function acessoOuErro(
  req: Request,
): Promise<{ acesso: Acesso } | { resposta: Response }> {
  if (origemDeMutacaoNaoConfiavel(req)) {
    return { resposta: Response.json({ erro: 'Origem não permitida.' }, { status: 403 }) }
  }

  const sessao = await lerSessao(req)
  if (!sessao) {
    return { resposta: Response.json(ERRO_SESSAO, { status: 401 }) }
  }

  const acesso = await acessoDaSessao(sessao)
  if (!acesso) {
    return { resposta: Response.json(ERRO_ACESSO, { status: 403 }) }
  }

  return { acesso }
}

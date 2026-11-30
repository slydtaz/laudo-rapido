import { sql } from 'drizzle-orm'

import { db } from '../db/client'
import { usuarios } from '../db/schema'
import { ERRO_SESSAO } from '../visita/acesso'
import { emailPermitido } from './allowlist'
import { lerSessao, type Sessao } from './session'

export { emailPermitido }

/** Identidade autorizada, vinculada à conta e ao tenant persistidos no banco. */
export type Acesso = { usuarioId: string; empresaId: string; email: string }

/** Resposta padrão para sessão válida sem autorização. */
export const ERRO_ACESSO = { erro: 'Aplicativo em desenvolvimento.' }

const METODOS_COM_MUTACAO = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * Defesa CSRF para rotas autenticadas por cookie. Rejeita origem explícita
 * diferente da origem da requisição e Fetch Metadata cross-site.
 * Origin ausente é permitido para clientes nativos/legados que não dependem
 * de cookies enviados automaticamente pelo navegador.
 */
export function origemDeMutacaoNaoConfiavel(req: Request): boolean {
  if (!METODOS_COM_MUTACAO.has(req.method.toUpperCase())) return false
  if (req.headers.get('sec-fetch-site')?.toLowerCase() === 'cross-site') return true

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
  const [usuario] = await db
    .select({ email: usuarios.email, empresaId: usuarios.empresaId })
    .from(usuarios)
    .where(sql`${usuarios.id}::text = ${sessao.usuarioId}`)
    .limit(1)

  // A sessão não é fonte de verdade para o tenant: ele deve continuar
  // correspondendo ao vínculo atual do usuário no banco. Falha fechada.
  if (
    !usuario ||
    usuario.empresaId !== sessao.empresaId ||
    !emailPermitido(usuario.email)
  ) {
    return null
  }

  return {
    usuarioId: sessao.usuarioId,
    empresaId: usuario.empresaId,
    email: usuario.email,
  }
}

/** Gate server-side único: sessão válida + vínculo de tenant + allowlist. */
export async function exigirAcesso(req: Request): Promise<Acesso | null> {
  const sessao = await lerSessao(req)
  if (!sessao) {
    return null
  }
  return acessoDaSessao(sessao)
}

/**
 * Variante para rotas: 401 para sessão inválida e 403 para usuário sem
 * autorização ou com tenant divergente. O navegador nunca decide o acesso.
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

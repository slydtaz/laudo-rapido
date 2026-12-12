import { and, eq, sql } from 'drizzle-orm'

import { db } from '../db/client'
import { membrosOrganizacao, usuarios } from '../db/schema'
import { ERRO_SESSAO } from '../visita/acesso'
import { emailPermitido } from './allowlist'
import { lerSessao, type Sessao } from './session'

export { emailPermitido }

/** Identidade autorizada, vinculada à conta e ao tenant persistidos no banco. */
export type Acesso = { usuarioId: string; empresaId: string; email: string }

/** Resposta padrão para sessão válida sem autorização. */
export const ERRO_ACESSO = { erro: 'Aplicativo em desenvolvimento.' }

const METODOS_COM_MUTACAO = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function ehLoopback(origem: string): boolean {
  try {
    const url = new URL(origem)
    return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname)
  } catch {
    return false
  }
}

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
    if (origin === 'null') return true
    const origemReq = new URL(req.url).origin
    if (new URL(origin).origin === origemReq) return false
    // Em desenvolvimento, localhost e 127.0.0.1 são o mesmo host lógico.
    return !(ehLoopback(origin) && ehLoopback(origemReq))
  } catch {
    return true
  }
}

/**
 * Acesso por e-mail: a allowlist de acesso antecipado continua valendo, mas
 * quem já tem vínculo ativo em uma organização pode entrar mesmo fora dela.
 */
export async function emailComAcesso(email: string): Promise<boolean> {
  if (emailPermitido(email)) return true

  const [linha] = await db
    .select({ id: membrosOrganizacao.id })
    .from(membrosOrganizacao)
    .innerJoin(usuarios, eq(usuarios.id, membrosOrganizacao.usuarioId))
    .where(
      and(
        eq(usuarios.email, email.trim().toLowerCase()),
        eq(membrosOrganizacao.statusMembro, 'ativo'),
      ),
    )
    .limit(1)

  return Boolean(linha)
}

async function acessoDaSessao(sessao: Sessao): Promise<Acesso | null> {
  // A sessão guarda `usuarioId` como texto; `usuarios.id` é uuid.
  const [usuario] = await db
    .select({
      email: usuarios.email,
      empresaId: usuarios.empresaId,
      statusMembro: usuarios.statusMembro,
    })
    .from(usuarios)
    .where(sql`${usuarios.id}::text = ${sessao.usuarioId}`)
    .limit(1)

  if (!usuario) return null

  // O vínculo ativo pode ser de qualquer organização, não só a principal do
  // cadastro. Sem vínculo explícito, aceita o formato legado (usuário único).
  const [membro] = await db
    .select({ statusMembro: membrosOrganizacao.statusMembro })
    .from(membrosOrganizacao)
    .where(
      and(
        eq(membrosOrganizacao.empresaId, sessao.empresaId),
        sql`${membrosOrganizacao.usuarioId}::text = ${sessao.usuarioId}`,
      ),
    )
    .limit(1)

  const statusEfetivo =
    membro?.statusMembro ??
    (usuario.empresaId === sessao.empresaId ? usuario.statusMembro : null)

  // A allowlist libera o acesso antecipado; um vínculo ativo na organização
  // libera quem entrou por convite. Sessão com vínculo suspenso falha fechada.
  const vinculoAtivo = membro?.statusMembro === 'ativo'
  const donoLegado =
    !membro &&
    statusEfetivo === 'ativo' &&
    usuario.empresaId === sessao.empresaId &&
    emailPermitido(usuario.email)

  if (!vinculoAtivo && !donoLegado) {
    return null
  }

  return {
    usuarioId: sessao.usuarioId,
    empresaId: sessao.empresaId,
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

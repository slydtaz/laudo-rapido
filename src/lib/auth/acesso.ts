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

  // A sessão não é fonte de verdade para o tenant: ele deve continuar
  // correspondendo ao vínculo atual do usuário no banco. Falha fechada.
  if (
    !statusEfetivo ||
    statusEfetivo !== 'ativo' ||
    !emailPermitido(usuario.email)
  ) {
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

import { and, eq, inArray, sql } from 'drizzle-orm'

import { db } from '@/lib/db/client'
import { identidadesOauth } from '@/lib/db/schema'

import { emailsCardAdmin, githubLoginsAdmin } from './config'

/**
 * Elegibilidade do dono para o card da home. Sempre escopada ao usuário
 * logado: e-mail na allowlist ou identidade GitHub dele na allowlist.
 */
export async function usuarioElegivelAdmin(
  usuarioId: string,
  email: string,
): Promise<boolean> {
  if (emailsCardAdmin().includes(email.trim().toLowerCase())) return true

  const logins = githubLoginsAdmin()
  if (!logins.length) return false

  try {
    const [linha] = await db
      .select({ id: identidadesOauth.id })
      .from(identidadesOauth)
      .where(
        and(
          eq(identidadesOauth.usuarioId, usuarioId),
          eq(identidadesOauth.provedor, 'github'),
          inArray(sql`lower(${identidadesOauth.login})`, logins),
        ),
      )
      .limit(1)
    return Boolean(linha)
  } catch {
    return false
  }
}

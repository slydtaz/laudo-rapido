import { and, eq, inArray, or, type SQL } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '../db/client'
import { visitaPermissoes, visitas, type Visita } from '../db/schema'
import { papelDoUsuario } from '../organizacao/service'

/** Resposta padrão para requisições sem sessão válida nas rotas autenticadas. */
export const ERRO_SESSAO = { erro: 'Sessão inválida ou expirada.' }

/**
 * RF-08: carrega uma visita somente quando ela pertence ao tenant da sessão.
 * `empresaId` vem sempre da sessão, nunca do corpo da requisição.
 */
export async function visitaDoTenant(
  id: string,
  empresaId: string,
): Promise<{ id: string } | null> {
  if (!z.uuid().safeParse(id).success) {
    return null
  }
  const [visita] = await db
    .select({ id: visitas.id })
    .from(visitas)
    .where(and(eq(visitas.id, id), eq(visitas.empresaId, empresaId)))
    .limit(1)
  return visita ?? null
}

/**
 * Acesso por autor: proprietário/admin veem o tenant; autor vê o próprio
 * laudo; concessão explícita libera leitura ou edição; laudo de equipe
 * entregue é legível por membros ativos. Edição continua restrita a
 * proprietário/admin/autor ou concessão de edição.
 */
export async function visitaComAcesso(
  id: string,
  empresaId: string,
  usuarioId: string,
  modo: 'ler' | 'editar',
): Promise<Visita | null> {
  if (!z.uuid().safeParse(id).success) return null
  const [visita] = await db
    .select()
    .from(visitas)
    .where(and(eq(visitas.id, id), eq(visitas.empresaId, empresaId)))
    .limit(1)
  if (!visita) return null

  const papel = await papelDoUsuario(usuarioId, empresaId)
  if (!papel) return null
  if (papel === 'proprietario' || papel === 'admin') return visita
  if (visita.criadoPor === usuarioId && (modo === 'ler' || papel !== 'leitor')) {
    return visita
  }

  const [permissao] = await db
    .select({ nivel: visitaPermissoes.nivel })
    .from(visitaPermissoes)
    .where(
      and(
        eq(visitaPermissoes.visitaId, id),
        eq(visitaPermissoes.empresaId, empresaId),
        eq(visitaPermissoes.usuarioId, usuarioId),
      ),
    )
    .limit(1)
  if (permissao) {
    if (modo === 'ler') return visita
    if (permissao.nivel === 'edicao') return visita
  }

  if (modo === 'ler' && visita.escopo === 'equipe' && visita.status === 'entregue') {
    return visita
  }
  return null
}

/**
 * Lista somente os laudos que o usuário pode ler: todos para gestores, e para
 * os demais o próprio acervo, laudos de equipe entregues e concessões.
 */
export async function listarVisitasComAcesso(
  empresaId: string,
  usuarioId: string,
): Promise<Visita[]> {
  const papel = await papelDoUsuario(usuarioId, empresaId)
  if (!papel) return []

  if (papel === 'proprietario' || papel === 'admin') {
    return db.select().from(visitas).where(eq(visitas.empresaId, empresaId))
  }

  const concessoes = await db
    .select({ visitaId: visitaPermissoes.visitaId })
    .from(visitaPermissoes)
    .where(
      and(
        eq(visitaPermissoes.empresaId, empresaId),
        eq(visitaPermissoes.usuarioId, usuarioId),
      ),
    )

  const condicoes: SQL[] = [
    eq(visitas.criadoPor, usuarioId),
    and(eq(visitas.escopo, 'equipe'), eq(visitas.status, 'entregue'))!,
  ]
  if (concessoes.length > 0) {
    condicoes.push(inArray(visitas.id, concessoes.map((item) => item.visitaId)))
  }

  return db
    .select()
    .from(visitas)
    .where(and(eq(visitas.empresaId, empresaId), or(...condicoes)))
}

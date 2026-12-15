import { randomUUID } from 'node:crypto'

import { desc, eq, sql } from 'drizzle-orm'

import { db } from '../db/client'
import { relatos } from '../db/schema'
import type {
  EmailRelatoStatus,
  Relato,
  StatusRelato,
} from './store-tipos'

const LIMITE_RELATOS = 1000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type LinhaRelato = typeof relatos.$inferSelect

function relatoDaLinha(linha: LinhaRelato): Relato {
  return {
    id: linha.id,
    categoria: linha.categoria,
    status: linha.status,
    titulo: linha.titulo,
    descricao: linha.descricao,
    pagina: linha.pagina,
    contato: linha.contato,
    autorEmail: linha.autorEmail,
    empresaId: linha.empresaId,
    userAgent: linha.userAgent,
    criadoEm: new Date(linha.criadoEm).toISOString(),
    emailStatus: linha.emailStatus,
    emailErro: linha.emailErro,
  }
}

export async function listarRelatos(limite = 200): Promise<Relato[]> {
  const total = Math.max(1, Math.min(limite, LIMITE_RELATOS))
  const linhas = await db
    .select()
    .from(relatos)
    .orderBy(desc(relatos.criadoEm))
    .limit(total)
  return linhas.map(relatoDaLinha)
}

export async function criarRelato(
  entrada: Omit<Relato, 'id' | 'status' | 'criadoEm' | 'emailStatus' | 'emailErro'> & {
    emailStatus?: EmailRelatoStatus
  },
): Promise<Relato> {
  const empresaId = entrada.empresaId && UUID.test(entrada.empresaId) ? entrada.empresaId : null
  const [linha] = await db
    .insert(relatos)
    .values({
      id: randomUUID(),
      categoria: entrada.categoria,
      status: 'novo',
      titulo: entrada.titulo.slice(0, 120),
      descricao: entrada.descricao.slice(0, 4000),
      pagina: entrada.pagina.slice(0, 200),
      contato: entrada.contato ? entrada.contato.slice(0, 160) : null,
      autorEmail: entrada.autorEmail ? entrada.autorEmail.slice(0, 160) : null,
      empresaId,
      userAgent: entrada.userAgent.slice(0, 180),
      emailStatus: entrada.emailStatus ?? 'pendente',
      emailErro: null,
    })
    .returning()

  await db.execute(sql`
    DELETE FROM relatos
    WHERE id IN (SELECT id FROM relatos ORDER BY criado_em DESC OFFSET ${LIMITE_RELATOS})
  `)
  return relatoDaLinha(linha)
}

export async function atualizarEmailRelato(
  id: string,
  status: EmailRelatoStatus,
  erro?: string,
): Promise<void> {
  if (!UUID.test(id)) return
  await db
    .update(relatos)
    .set({ emailStatus: status, emailErro: erro ? erro.slice(0, 300) : null })
    .where(eq(relatos.id, id))
}

export async function atualizarStatusRelato(
  id: string,
  status: StatusRelato,
): Promise<Relato | null> {
  if (!UUID.test(id)) return null
  const [linha] = await db
    .update(relatos)
    .set({ status })
    .where(eq(relatos.id, id))
    .returning()
  return linha ? relatoDaLinha(linha) : null
}

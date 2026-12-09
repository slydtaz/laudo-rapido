import { and, asc, eq, lt, or } from 'drizzle-orm'
import { db, type Banco } from '../db/client'
import { emailsOutbox } from '../db/schema'

export type EmailOutboxDto = {
  id: string
  empresaId: string | null
  destinatario: string
  assunto: string
  corpo: string
  tipo: string
  status: 'pendente' | 'enviado' | 'falhou'
  tentativas: number
  criadoEm: string | null
}

export type NovoEmail = {
  empresaId?: string | null
  destinatario: string
  assunto: string
  corpo: string
  tipo: string
}

/**
 * Enfileira um e-mail transacional. A requisição nunca espera o provedor:
 * um consumidor externo lê os registros pendentes e atualiza o status.
 */
export async function enfileirarEmail(
  input: NovoEmail,
  banco: Banco = db,
): Promise<void> {
  await banco.insert(emailsOutbox).values({
    empresaId: input.empresaId ?? null,
    destinatario: input.destinatario.trim().toLowerCase(),
    assunto: input.assunto,
    corpo: input.corpo,
    tipo: input.tipo,
  })
}

export async function listarEmailsPendentes(limite = 50): Promise<EmailOutboxDto[]> {
  const linhas = await db
    .select()
    .from(emailsOutbox)
    .where(
      or(
        eq(emailsOutbox.status, 'pendente'),
        and(eq(emailsOutbox.status, 'falhou'), lt(emailsOutbox.tentativas, 3)),
      ),
    )
    .orderBy(asc(emailsOutbox.criadoEm))
    .limit(Math.min(Math.max(limite, 1), 200))

  return linhas.map((linha) => ({
    id: linha.id,
    empresaId: linha.empresaId,
    destinatario: linha.destinatario,
    assunto: linha.assunto,
    corpo: linha.corpo,
    tipo: linha.tipo,
    status: linha.status,
    tentativas: linha.tentativas,
    criadoEm: linha.criadoEm?.toISOString() ?? null,
  }))
}

export async function marcarEmailEnviado(id: string): Promise<void> {
  await db
    .update(emailsOutbox)
    // O corpo pode conter token de convite/verificação; depois do envio ele
    // não precisa mais existir no banco.
    .set({ status: 'enviado', enviadoEm: new Date(), ultimoErro: null, corpo: '' })
    .where(eq(emailsOutbox.id, id))
}

export async function marcarEmailFalha(id: string, erro: string): Promise<void> {
  const [linha] = await db
    .select({ tentativas: emailsOutbox.tentativas })
    .from(emailsOutbox)
    .where(eq(emailsOutbox.id, id))
    .limit(1)
  const tentativas = (linha?.tentativas ?? 0) + 1

  await db
    .update(emailsOutbox)
    .set({
      status: 'falhou',
      tentativas,
      ultimoErro: erro.slice(0, 500),
      // Depois da última tentativa o corpo pode conter token válido; apaga.
      ...(tentativas >= 3 ? { corpo: '' } : {}),
    })
    .where(eq(emailsOutbox.id, id))
}

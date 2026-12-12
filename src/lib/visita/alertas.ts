import { eq } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { empresas, type Visita } from '../db/schema'
import { enfileirarEmail } from '../email/outbox'

function texto(valor: unknown, padrao: string): string {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : padrao
}

/**
 * Alerta a organização quando um laudo entra ou muda. O e-mail é opcional por
 * organização e sempre passa pelo outbox, fora do caminho crítico da visita.
 */
export async function enfileirarAlertaLaudo(
  visita: Visita,
  acao: 'criado' | 'atualizado',
  banco: Banco = db,
): Promise<void> {
  const [empresa] = await banco
    .select({ emailAlertas: empresas.emailAlertas })
    .from(empresas)
    .where(eq(empresas.id, visita.empresaId))
    .limit(1)

  if (!empresa?.emailAlertas) return

  const cliente = texto(visita.dados.cliente, 'Cliente não informado')
  const tipo = texto(visita.dados.tipo, 'Visita técnica')
  const acaoRotulo = acao === 'criado' ? 'Novo laudo' : 'Laudo atualizado'

  await enfileirarEmail(
    {
      empresaId: visita.empresaId,
      destinatario: empresa.emailAlertas,
      assunto: `LaudoRápido · ${acaoRotulo}: ${cliente}`,
      corpo: [
        `${acaoRotulo} em ${cliente}.`,
        `Tipo: ${tipo}.`,
        `Status: ${visita.status}.`,
        `Laudo: ${visita.id}.`,
      ].join('\n'),
      tipo: 'alerta_laudo',
    },
    banco,
  )
}

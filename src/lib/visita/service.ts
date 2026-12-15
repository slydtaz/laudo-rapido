import { randomBytes } from 'node:crypto'

import { and, eq } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { empresas, modelosVisita, visitas, type Visita } from '../db/schema'
import { ehIdModeloPronto, modeloProntoPorId } from '../modelos/prontos'
import { registrarEvento } from '../organizacao/eventos'
import { papelDoUsuario } from '../organizacao/service'
import { exigirRecursoPlano } from '../saas/guardas'
import { exigirLimiteLaudos } from '../saas/limites'
import { enfileirarAlertaLaudo } from './alertas'
import { registrarVersao } from './historico'
import type { CriarVisita } from './dto'

export { criarVisitaSchema } from './dto'
export type { CriarVisita }

export class ModeloNaoEncontrado extends Error {
  constructor() {
    super('Modelo de visita não encontrado para esta empresa.')
    this.name = 'ModeloNaoEncontrado'
  }
}

export class VisitaNaoEncontrada extends Error {
  constructor() {
    super('Laudo não encontrado para esta empresa.')
    this.name = 'VisitaNaoEncontrada'
  }
}

export class VisitaConcluida extends Error {
  constructor() {
    super('Laudos entregues são somente leitura.')
    this.name = 'VisitaConcluida'
  }
}

export class SemPermissaoCriarVisita extends Error {
  constructor() {
    super('Seu papel atual não permite criar laudos. Envie uma proposta para revisão.')
    this.name = 'SemPermissaoCriarVisita'
  }
}

export type DadosVisitaEditavel = {
  cliente: string
  tipo: string
  observacoes: string
  camposExtras?: import('../modelos/tipos').CampoExtraLaudo[]
}

/**
 * A presença de um UUID não comprova posse. A associação só é válida quando
 * o modelo pertence ao mesmo tenant que será usado para gravar a visita.
 * O cliente Drizzle pode ser a conexão global ou a transação do sync.
 */
export async function validarModeloDaEmpresa(
  modeloId: string | null | undefined,
  empresaId: string,
  banco: Banco = db,
): Promise<void> {
  if (!modeloId) return

  // `pronto:<id>` é modelo da biblioteca oficial, permitido em todos os planos
  // e sem linha em modelos_visita; o snapshot dos campos vai no próprio laudo.
  if (ehIdModeloPronto(modeloId)) {
    if (!modeloProntoPorId(modeloId)) throw new ModeloNaoEncontrado()
    return
  }

  const [modelo] = await banco
    .select({ id: modelosVisita.id })
    .from(modelosVisita)
    .where(and(eq(modelosVisita.id, modeloId), eq(modelosVisita.empresaId, empresaId)))
    .limit(1)

  if (!modelo) throw new ModeloNaoEncontrado()

  // Modelos personalizados são recurso pago; o servidor nunca confia no cliente.
  await exigirRecursoPlano(empresaId, 'modelosPersonalizados', banco)
}

async function visitaExistente(
  banco: Banco,
  empresaId: string,
  clientId: string,
): Promise<Visita | null> {
  const [existente] = await banco
    .select()
    .from(visitas)
    .where(and(eq(visitas.empresaId, empresaId), eq(visitas.clientId, clientId)))
    .limit(1)
  return existente ?? null
}

function validarAutorDaDuplicata(existente: Visita, autorId?: string | null): Visita {
  // Não devolve o token de um laudo de outro autor só porque o clientId
  // foi reaproveitado.
  if (existente.criadoPor && autorId && existente.criadoPor !== autorId) {
    throw new VisitaNaoEncontrada()
  }
  return existente
}

/**
 * Serializa criações de laudo da mesma organização dentro da transação. Sem
 * isso, requisições concorrentes poderiam passar juntas pela checagem da cota
 * diária do plano Gratuito.
 */
export async function travarEmpresaParaLaudo(
  banco: Banco,
  empresaId: string,
): Promise<void> {
  await banco
    .select({ id: empresas.id })
    .from(empresas)
    .where(eq(empresas.id, empresaId))
    .for('update')
}

/**
 * Grava uma visita no tenant informado. O token opaco de 24 bytes (base64url)
 * é a credencial do link público de compartilhamento (`/o/:token`).
 *
 * `permitirLeitor` existe apenas para a aprovação de propostas: o conteúdo já
 * passou por um gestor, então o autor `leitor` pode ter o laudo criado.
 */
export async function criarVisita(
  input: CriarVisita,
  empresaId: string,
  autorId?: string | null,
  banco: Banco = db,
  opcoes: { permitirLeitor?: boolean } = {},
): Promise<Visita> {
  if (autorId && !opcoes.permitirLeitor) {
    const papel = await papelDoUsuario(autorId, empresaId)
    if (!papel || papel === 'leitor') throw new SemPermissaoCriarVisita()
  }

  const executar = async (tx: Banco): Promise<Visita> => {
    await travarEmpresaParaLaudo(tx, empresaId)

    // Reenvio idempotente do mesmo laudo não consome cota nem exige o modelo
    // original (que pode ter sido bloqueado após downgrade de plano).
    const existente = await visitaExistente(tx, empresaId, input.clientId)
    if (existente) return validarAutorDaDuplicata(existente, autorId)

    await validarModeloDaEmpresa(input.modeloId, empresaId, tx)
    await exigirLimiteLaudos(empresaId, 1, tx)

    const modeloIdBanco =
      input.modeloId && !ehIdModeloPronto(input.modeloId) ? input.modeloId : null
    const [inserida] = await tx
      .insert(visitas)
      .values({
        empresaId,
        clientId: input.clientId,
        modeloId: modeloIdBanco,
        status: 'sincronizada',
        dados: input.dados,
        token: randomBytes(24).toString('base64url'),
        criadoPor: autorId ?? null,
        capturadoEm: input.capturadoEm,
      })
      .onConflictDoNothing({
        target: [visitas.empresaId, visitas.clientId],
      })
      .returning()

    if (!inserida) {
      const concorrente = await visitaExistente(tx, empresaId, input.clientId)
      if (!concorrente) throw new VisitaNaoEncontrada()
      return validarAutorDaDuplicata(concorrente, autorId)
    }

    await registrarVersao(inserida, autorId, tx)
    await registrarEvento(
      {
        empresaId,
        tipo: 'laudo.criado',
        atorId: autorId ?? null,
        entidadeId: inserida.id,
        titulo: `Laudo de ${typeof inserida.dados.cliente === 'string' ? inserida.dados.cliente : 'cliente'}`,
        detalhe: `${typeof inserida.dados.tipo === 'string' ? inserida.dados.tipo : 'Visita técnica'} · ${inserida.status}`,
      },
      tx,
    )
    await enfileirarAlertaLaudo(inserida, 'criado', tx)
    return inserida
  }

  // Chamadas com o cliente global rodam em transação própria para que o lock
  // da empresa e a inserção sejam atômicos. Quem já está em transação passa o
  // `tx` e continua na mesma transação.
  if (banco === db) return db.transaction(executar)
  return executar(banco)
}

/** Lista somente as visitas do tenant da sessão (RF-08). */
export async function listarVisitas(empresaId: string): Promise<Visita[]> {
  return db.select().from(visitas).where(eq(visitas.empresaId, empresaId))
}

/** Rascunhos e sincronizados podem ser editados; entregues são somente leitura. */
export async function atualizarVisita(
  id: string,
  empresaId: string,
  dados: DadosVisitaEditavel,
  autorId?: string | null,
  banco: Banco = db,
): Promise<Visita> {
  const [visita] = await banco
    .select()
    .from(visitas)
    .where(and(eq(visitas.id, id), eq(visitas.empresaId, empresaId)))
    .limit(1)
  if (!visita) throw new VisitaNaoEncontrada()
  if (visita.status === 'entregue') throw new VisitaConcluida()

  const [atualizada] = await banco
    .update(visitas)
    .set({ dados, atualizadoEm: new Date() })
    .where(and(eq(visitas.id, id), eq(visitas.empresaId, empresaId)))
    .returning()

  await registrarVersao(atualizada, autorId, banco)
  await registrarEvento(
    {
      empresaId,
      tipo: 'laudo.atualizado',
      atorId: autorId ?? null,
      entidadeId: atualizada.id,
      titulo: `Laudo de ${typeof atualizada.dados.cliente === 'string' ? atualizada.dados.cliente : 'cliente'} atualizado`,
      detalhe: `${typeof atualizada.dados.tipo === 'string' ? atualizada.dados.tipo : 'Visita técnica'} · ${atualizada.status}`,
    },
    banco,
  )
  await enfileirarAlertaLaudo(atualizada, 'atualizado', banco)
  return atualizada
}

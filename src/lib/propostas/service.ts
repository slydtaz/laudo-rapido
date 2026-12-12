import { randomUUID } from 'node:crypto'

import { and, desc, eq } from 'drizzle-orm'

import { db } from '../db/client'
import { pastas, propostas, usuarios, visitas } from '../db/schema'
import { registrarEvento } from '../organizacao/eventos'
import { exigirGestor, papelDoUsuario } from '../organizacao/service'
import { visitaComAcesso } from '../visita/acesso'
import {
  atualizarVisita,
  criarVisita,
  VisitaConcluida,
  VisitaNaoEncontrada,
} from '../visita/service'

export const TIPOS_PROPOSTA = ['criar_laudo', 'editar_laudo'] as const
export type TipoProposta = (typeof TIPOS_PROPOSTA)[number]

export const STATUS_PROPOSTA = [
  'pendente',
  'aprovada',
  'rejeitada',
  'cancelada',
] as const
export type StatusProposta = (typeof STATUS_PROPOSTA)[number]

export type DadosProposta = {
  cliente: string
  tipo: string
  observacoes: string
}

export class PropostaInvalida extends Error {
  constructor(message = 'Proposta inválida.') {
    super(message)
    this.name = 'PropostaInvalida'
  }
}

export class PropostaNaoEncontrada extends Error {
  constructor(message = 'Proposta não encontrada.') {
    super(message)
    this.name = 'PropostaNaoEncontrada'
  }
}

export class SemPermissaoProposta extends Error {
  constructor() {
    super('Seu vínculo atual não permite propor mudanças.')
    this.name = 'SemPermissaoProposta'
  }
}

export type PropostaDto = {
  id: string
  tipo: TipoProposta
  status: StatusProposta
  visitaId: string | null
  pastaId: string | null
  autorId: string | null
  autorNome: string
  autorEmail: string | null
  dados: DadosProposta
  observacao: string | null
  motivoRejeicao: string | null
  revisadoEm: string | null
  criadoEm: string | null
  visitaCliente: string | null
}

function tipoValido(valor: string): TipoProposta {
  return valor === 'editar_laudo' ? 'editar_laudo' : 'criar_laudo'
}

function statusValido(valor: string): StatusProposta {
  return (STATUS_PROPOSTA as readonly string[]).includes(valor)
    ? (valor as StatusProposta)
    : 'pendente'
}

function clienteDaVisita(dados: unknown): string | null {
  if (!dados || typeof dados !== 'object' || !('cliente' in dados)) return null
  const cliente = (dados as { cliente?: unknown }).cliente
  return typeof cliente === 'string' && cliente.trim() ? cliente.trim() : null
}

function propostaDto(linha: {
  id: string
  tipo: string
  status: string
  visitaId: string | null
  pastaId: string | null
  autorId: string | null
  dados: DadosProposta
  observacao: string | null
  motivoRejeicao: string | null
  revisadoEm: Date | null
  criadoEm: Date | null
  autorNome: string | null
  autorEmail: string | null
  visitaDados: unknown
}): PropostaDto {
  return {
    id: linha.id,
    tipo: tipoValido(linha.tipo),
    status: statusValido(linha.status),
    visitaId: linha.visitaId,
    pastaId: linha.pastaId,
    autorId: linha.autorId,
    autorNome: linha.autorNome?.trim() || linha.autorEmail || 'Pessoa',
    autorEmail: linha.autorEmail,
    dados: linha.dados,
    observacao: linha.observacao,
    motivoRejeicao: linha.motivoRejeicao,
    revisadoEm: linha.revisadoEm?.toISOString() ?? null,
    criadoEm: linha.criadoEm?.toISOString() ?? null,
    visitaCliente: clienteDaVisita(linha.visitaDados),
  }
}

export async function criarProposta(
  empresaId: string,
  autorId: string,
  input: {
    tipo: TipoProposta
    visitaId?: string | null
    pastaId?: string | null
    dados: DadosProposta
    observacao?: string | null
  },
): Promise<PropostaDto> {
  const papel = await papelDoUsuario(autorId, empresaId)
  if (!papel) throw new SemPermissaoProposta()

  if (!(TIPOS_PROPOSTA as readonly string[]).includes(input.tipo)) {
    throw new PropostaInvalida('Tipo de proposta inválido.')
  }

  const dados: DadosProposta = {
    cliente: input.dados.cliente.trim(),
    tipo: input.dados.tipo.trim(),
    observacoes: input.dados.observacoes.trim(),
  }
  if (!dados.cliente || !dados.tipo) {
    throw new PropostaInvalida('Informe cliente e tipo do laudo.')
  }
  if (dados.observacoes.length > 2000) {
    throw new PropostaInvalida('As observações devem ter no máximo 2000 caracteres.')
  }

  if (input.tipo === 'editar_laudo') {
    if (!input.visitaId) throw new PropostaInvalida('Informe o laudo a alterar.')
    const visita = await visitaComAcesso(input.visitaId, empresaId, autorId, 'ler')
    if (!visita) throw new PropostaNaoEncontrada('Laudo não encontrado.')
  }

  if (input.pastaId) {
    const [pasta] = await db
      .select({
        id: pastas.id,
        escopo: pastas.escopo,
        proprietarioId: pastas.proprietarioId,
      })
      .from(pastas)
      .where(and(eq(pastas.id, input.pastaId), eq(pastas.empresaId, empresaId)))
      .limit(1)
    if (!pasta) throw new PropostaInvalida('Pasta não encontrada.')
    if (pasta.escopo === 'pessoal' && pasta.proprietarioId !== autorId) {
      throw new PropostaInvalida('Escolha uma pasta pessoal sua ou uma pasta de equipe.')
    }
  }

  const criada = await db.transaction(async (tx) => {
    const [linha] = await tx
      .insert(propostas)
      .values({
        empresaId,
        tipo: input.tipo,
        visitaId: input.tipo === 'editar_laudo' ? input.visitaId ?? null : null,
        pastaId: input.pastaId ?? null,
        autorId,
        dados,
        observacao: input.observacao?.trim() || null,
      })
      .returning()

    await registrarEvento(
      {
        empresaId,
        tipo: 'proposta.criada',
        atorId: autorId,
        entidadeId: linha.id,
        titulo: `Proposta: ${dados.cliente}`,
        detalhe:
          input.tipo === 'criar_laudo'
            ? 'Criação de laudo aguardando revisão'
            : 'Alteração de laudo aguardando revisão',
      },
      tx,
    )

    return linha
  })

  const [autor] = await db
    .select({ nome: usuarios.nome, email: usuarios.email })
    .from(usuarios)
    .where(eq(usuarios.id, autorId))
    .limit(1)

  const [visita] = criada.visitaId
    ? await db
        .select({ dados: visitas.dados })
        .from(visitas)
        .where(eq(visitas.id, criada.visitaId))
        .limit(1)
    : [undefined]

  return propostaDto({
    ...criada,
    autorNome: autor?.nome ?? null,
    autorEmail: autor?.email ?? null,
    visitaDados: visita?.dados ?? null,
  })
}

export async function listarPropostas(
  empresaId: string,
  usuarioId: string,
): Promise<PropostaDto[]> {
  const papel = await papelDoUsuario(usuarioId, empresaId)
  if (!papel) throw new SemPermissaoProposta()

  const gestor = papel === 'proprietario' || papel === 'admin'
  const filtro = gestor
    ? eq(propostas.empresaId, empresaId)
    : and(eq(propostas.empresaId, empresaId), eq(propostas.autorId, usuarioId))

  const linhas = await db
    .select({
      id: propostas.id,
      tipo: propostas.tipo,
      status: propostas.status,
      visitaId: propostas.visitaId,
      pastaId: propostas.pastaId,
      autorId: propostas.autorId,
      dados: propostas.dados,
      observacao: propostas.observacao,
      motivoRejeicao: propostas.motivoRejeicao,
      revisadoEm: propostas.revisadoEm,
      criadoEm: propostas.criadoEm,
      autorNome: usuarios.nome,
      autorEmail: usuarios.email,
      visitaDados: visitas.dados,
    })
    .from(propostas)
    .leftJoin(usuarios, eq(usuarios.id, propostas.autorId))
    .leftJoin(visitas, eq(visitas.id, propostas.visitaId))
    .where(filtro)
    .orderBy(desc(propostas.criadoEm))

  return linhas.map(propostaDto)
}

export async function aprovarProposta(
  id: string,
  empresaId: string,
  revisorId: string,
): Promise<{ visitaId: string }> {
  await exigirGestor(revisorId, empresaId)

  return db.transaction(async (tx) => {
    const [proposta] = await tx
      .update(propostas)
      .set({
        status: 'aprovada',
        revisadoPor: revisorId,
        revisadoEm: new Date(),
        atualizadoEm: new Date(),
      })
      .where(
        and(
          eq(propostas.id, id),
          eq(propostas.empresaId, empresaId),
          eq(propostas.status, 'pendente'),
        ),
      )
      .returning()

    if (!proposta) throw new PropostaNaoEncontrada()

    let visitaId: string
    if (proposta.tipo === 'criar_laudo') {
      const visita = await criarVisita(
        {
          clientId: randomUUID(),
          dados: proposta.dados,
          capturadoEm: new Date(),
        },
        empresaId,
        proposta.autorId,
        tx,
        { permitirLeitor: true },
      )
      visitaId = visita.id
      if (proposta.pastaId) {
        await tx
          .update(visitas)
          .set({ pastaId: proposta.pastaId })
          .where(eq(visitas.id, visita.id))
      }
    } else {
      if (!proposta.visitaId) throw new PropostaInvalida('Laudo não informado.')
      await atualizarVisita(
        proposta.visitaId,
        empresaId,
        proposta.dados,
        proposta.autorId ?? revisorId,
        tx,
      )
      visitaId = proposta.visitaId
      if (proposta.pastaId) {
        await tx
          .update(visitas)
          .set({ pastaId: proposta.pastaId })
          .where(eq(visitas.id, proposta.visitaId))
      }
    }

    await registrarEvento(
      {
        empresaId,
        tipo: 'proposta.aprovada',
        atorId: revisorId,
        entidadeId: proposta.id,
        titulo: `Proposta de ${proposta.dados.cliente} aprovada`,
        detalhe:
          proposta.tipo === 'criar_laudo'
            ? 'Laudo criado após revisão'
            : 'Laudo atualizado após revisão',
      },
      tx,
    )

    return { visitaId }
  })
}

export async function rejeitarProposta(
  id: string,
  empresaId: string,
  revisorId: string,
  motivo?: string | null,
): Promise<void> {
  await exigirGestor(revisorId, empresaId)

  await db.transaction(async (tx) => {
    const [proposta] = await tx
      .update(propostas)
      .set({
        status: 'rejeitada',
        revisadoPor: revisorId,
        revisadoEm: new Date(),
        motivoRejeicao: motivo?.trim() || null,
        atualizadoEm: new Date(),
      })
      .where(
        and(
          eq(propostas.id, id),
          eq(propostas.empresaId, empresaId),
          eq(propostas.status, 'pendente'),
        ),
      )
      .returning()

    if (!proposta) throw new PropostaNaoEncontrada()

    await registrarEvento(
      {
        empresaId,
        tipo: 'proposta.rejeitada',
        atorId: revisorId,
        entidadeId: proposta.id,
        titulo: `Proposta de ${proposta.dados.cliente} rejeitada`,
        detalhe: motivo?.trim() || null,
      },
      tx,
    )
  })
}

export async function cancelarProposta(
  id: string,
  empresaId: string,
  autorId: string,
): Promise<void> {
  const [proposta] = await db
    .update(propostas)
    .set({ status: 'cancelada', atualizadoEm: new Date() })
    .where(
      and(
        eq(propostas.id, id),
        eq(propostas.empresaId, empresaId),
        eq(propostas.autorId, autorId),
        eq(propostas.status, 'pendente'),
      ),
    )
    .returning()

  if (!proposta) throw new PropostaNaoEncontrada()

  await registrarEvento({
    empresaId,
    tipo: 'proposta.cancelada',
    atorId: autorId,
    entidadeId: proposta.id,
    titulo: `Proposta de ${proposta.dados.cliente} cancelada`,
  })
}

export { VisitaConcluida, VisitaNaoEncontrada }

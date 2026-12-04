import { and, eq, inArray } from 'drizzle-orm'

import { db } from '../db/client'
import { pastas, visitas, type Pasta } from '../db/schema'

export const MAX_PROFUNDIDADE_PASTA = 4

export class PastaNaoEncontrada extends Error {
  constructor() {
    super('Pasta não encontrada para esta empresa.')
    this.name = 'PastaNaoEncontrada'
  }
}

export class PastaInvalida extends Error {
  constructor() {
    super('O nome da pasta deve ter entre 1 e 80 caracteres.')
    this.name = 'PastaInvalida'
  }
}

export class PastaDuplicada extends Error {
  constructor() {
    super('Já existe uma pasta com este nome neste nível.')
    this.name = 'PastaDuplicada'
  }
}

export class LimiteProfundidade extends Error {
  constructor() {
    super(`Pastas podem ter no máximo ${MAX_PROFUNDIDADE_PASTA} níveis.`)
    this.name = 'LimiteProfundidade'
  }
}

export class CicloPasta extends Error {
  constructor() {
    super('Uma pasta não pode ser movida para dentro dela mesma.')
    this.name = 'CicloPasta'
  }
}

export class PastaNaoVazia extends Error {
  constructor() {
    super('Mova ou remova o conteúdo antes de excluir esta pasta.')
    this.name = 'PastaNaoVazia'
  }
}

export type EscopoPasta = 'pessoal' | 'equipe'

export type CriarPastaInput = {
  nome: string
  parentId?: string | null
  escopo?: EscopoPasta
}

export type AtualizarPastaInput = {
  nome?: string
  parentId?: string | null
}

function ehViolacaoUnica(erro: unknown): boolean {
  const e = erro as { code?: string; cause?: { code?: string } }
  return e.code === '23505' || e.cause?.code === '23505'
}

function nomeValido(nome: string): string {
  const limpo = nome.trim()
  if (limpo.length < 1 || limpo.length > 80) {
    throw new PastaInvalida()
  }
  return limpo
}

async function buscarPasta(id: string, empresaId: string): Promise<Pasta> {
  const [pasta] = await db
    .select()
    .from(pastas)
    .where(and(eq(pastas.id, id), eq(pastas.empresaId, empresaId)))
    .limit(1)
  if (!pasta) throw new PastaNaoEncontrada()
  return pasta
}

/** Raiz = 1. Sobe pelos pais até o topo, com limite de segurança. */
export async function profundidadePasta(id: string, empresaId: string): Promise<number> {
  let atual: string | null = id
  let profundidade = 0
  for (let i = 0; i < 16 && atual; i += 1) {
    const [linha] = await db
      .select({ parentId: pastas.parentId })
      .from(pastas)
      .where(and(eq(pastas.id, atual), eq(pastas.empresaId, empresaId)))
      .limit(1)
    if (!linha) throw new PastaNaoEncontrada()
    profundidade += 1
    atual = linha.parentId
  }
  return profundidade
}

async function alturaSubarvore(id: string, empresaId: string): Promise<number> {
  let nivel = [id]
  let altura = 1
  for (let i = 0; i < MAX_PROFUNDIDADE_PASTA; i += 1) {
    const filhos = await db
      .select({ id: pastas.id })
      .from(pastas)
      .where(and(eq(pastas.empresaId, empresaId), inArray(pastas.parentId, nivel)))
    if (filhos.length === 0) break
    nivel = filhos.map((filho) => filho.id)
    altura += 1
  }
  return altura
}

async function ehDescendente(
  candidatoId: string,
  ancestralId: string,
  empresaId: string,
): Promise<boolean> {
  let atual: string | null = candidatoId
  for (let i = 0; i < 16 && atual; i += 1) {
    if (atual === ancestralId) return true
    const [linha] = await db
      .select({ parentId: pastas.parentId })
      .from(pastas)
      .where(and(eq(pastas.id, atual), eq(pastas.empresaId, empresaId)))
      .limit(1)
    if (!linha) throw new PastaNaoEncontrada()
    atual = linha.parentId
  }
  return false
}

export async function listarPastas(empresaId: string): Promise<Pasta[]> {
  return db
    .select()
    .from(pastas)
    .where(eq(pastas.empresaId, empresaId))
    .orderBy(pastas.nome)
}

export async function criarPasta(
  input: CriarPastaInput,
  empresaId: string,
  usuarioId: string,
): Promise<Pasta> {
  const nome = nomeValido(input.nome)
  let profundidade = 1
  if (input.parentId) {
    await buscarPasta(input.parentId, empresaId)
    profundidade = (await profundidadePasta(input.parentId, empresaId)) + 1
    if (profundidade > MAX_PROFUNDIDADE_PASTA) throw new LimiteProfundidade()
  }

  try {
    const [pasta] = await db
      .insert(pastas)
      .values({
        empresaId,
        nome,
        parentId: input.parentId ?? null,
        escopo: input.escopo === 'equipe' ? 'equipe' : 'pessoal',
        proprietarioId: input.escopo === 'equipe' ? null : usuarioId,
      })
      .returning()
    return pasta
  } catch (erro) {
    if (ehViolacaoUnica(erro)) throw new PastaDuplicada()
    throw erro
  }
}

export async function renomearPasta(
  id: string,
  nome: string,
  empresaId: string,
): Promise<Pasta> {
  await buscarPasta(id, empresaId)
  try {
    const [pasta] = await db
      .update(pastas)
      .set({ nome: nomeValido(nome), atualizadoEm: new Date() })
      .where(and(eq(pastas.id, id), eq(pastas.empresaId, empresaId)))
      .returning()
    return pasta
  } catch (erro) {
    if (ehViolacaoUnica(erro)) throw new PastaDuplicada()
    throw erro
  }
}

export async function moverPasta(
  id: string,
  novoParentId: string | null,
  empresaId: string,
): Promise<Pasta> {
  await buscarPasta(id, empresaId)
  if (novoParentId) {
    if (novoParentId === id) throw new CicloPasta()
    await buscarPasta(novoParentId, empresaId)
    if (await ehDescendente(novoParentId, id, empresaId)) throw new CicloPasta()
    const novaProfundidade = (await profundidadePasta(novoParentId, empresaId)) + 1
    const altura = await alturaSubarvore(id, empresaId)
    if (novaProfundidade + altura - 1 > MAX_PROFUNDIDADE_PASTA) {
      throw new LimiteProfundidade()
    }
  }

  const [pasta] = await db
    .update(pastas)
    .set({ parentId: novoParentId, atualizadoEm: new Date() })
    .where(and(eq(pastas.id, id), eq(pastas.empresaId, empresaId)))
    .returning()
  return pasta
}

export async function excluirPasta(id: string, empresaId: string): Promise<void> {
  await buscarPasta(id, empresaId)
  const [filho] = await db
    .select({ id: pastas.id })
    .from(pastas)
    .where(and(eq(pastas.empresaId, empresaId), eq(pastas.parentId, id)))
    .limit(1)
  const [visita] = await db
    .select({ id: visitas.id })
    .from(visitas)
    .where(and(eq(visitas.empresaId, empresaId), eq(visitas.pastaId, id)))
    .limit(1)
  if (filho || visita) throw new PastaNaoVazia()
  await db.delete(pastas).where(and(eq(pastas.id, id), eq(pastas.empresaId, empresaId)))
}

/** Move uma visita para uma pasta (ou para "sem pasta"). */
export async function moverVisitaParaPasta(
  visitaId: string,
  pastaId: string | null,
  empresaId: string,
): Promise<void> {
  const [visita] = await db
    .select({ id: visitas.id })
    .from(visitas)
    .where(and(eq(visitas.id, visitaId), eq(visitas.empresaId, empresaId)))
    .limit(1)
  if (!visita) throw new PastaNaoEncontrada()
  if (pastaId) await buscarPasta(pastaId, empresaId)
  await db
    .update(visitas)
    .set({ pastaId, atualizadoEm: new Date() })
    .where(and(eq(visitas.id, visitaId), eq(visitas.empresaId, empresaId)))
}

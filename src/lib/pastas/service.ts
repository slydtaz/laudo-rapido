import { and, eq, inArray, or } from 'drizzle-orm'

import { db } from '../db/client'
import { pastas, visitas, type Pasta } from '../db/schema'
import { papelDoUsuario, type PapelMembro } from '../organizacao/service'
import { registrarVersao } from '../visita/historico'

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

export class SemPermissaoPasta extends Error {
  constructor() {
    super('Você não tem permissão para acessar ou alterar esta pasta.')
    this.name = 'SemPermissaoPasta'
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

async function atorDaPasta(usuarioId: string, empresaId: string): Promise<PapelMembro> {
  const papel = await papelDoUsuario(usuarioId, empresaId)
  if (!papel) throw new SemPermissaoPasta()
  return papel
}

function gestorDeEquipe(papel: PapelMembro): boolean {
  return papel === 'proprietario' || papel === 'admin'
}

function visivelPara(pasta: Pasta, usuarioId: string): boolean {
  return pasta.escopo === 'equipe' || pasta.proprietarioId === usuarioId
}

function editavelPor(pasta: Pasta, usuarioId: string, papel: PapelMembro): boolean {
  if (papel === 'leitor') return false
  if (pasta.escopo === 'equipe') return gestorDeEquipe(papel)
  return pasta.proprietarioId === usuarioId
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

export async function listarPastas(empresaId: string, usuarioId: string): Promise<Pasta[]> {
  await atorDaPasta(usuarioId, empresaId)
  return db
    .select()
    .from(pastas)
    .where(
      and(
        eq(pastas.empresaId, empresaId),
        or(eq(pastas.escopo, 'equipe'), eq(pastas.proprietarioId, usuarioId)),
      ),
    )
    .orderBy(pastas.nome)
}

export async function criarPasta(
  input: CriarPastaInput,
  empresaId: string,
  usuarioId: string,
): Promise<Pasta> {
  const papel = await atorDaPasta(usuarioId, empresaId)
  if (papel === 'leitor') throw new SemPermissaoPasta()

  const nome = nomeValido(input.nome)
  let parent: Pasta | null = null
  let profundidade = 1
  if (input.parentId) {
    parent = await buscarPasta(input.parentId, empresaId)
    if (!visivelPara(parent, usuarioId)) throw new SemPermissaoPasta()
    profundidade = (await profundidadePasta(input.parentId, empresaId)) + 1
    if (profundidade > MAX_PROFUNDIDADE_PASTA) throw new LimiteProfundidade()
  }

  const escopo: EscopoPasta =
    input.escopo ?? (parent?.escopo === 'equipe' ? 'equipe' : 'pessoal')
  if (parent && parent.escopo !== escopo) throw new SemPermissaoPasta()
  if (escopo === 'equipe' && !gestorDeEquipe(papel)) throw new SemPermissaoPasta()

  try {
    const [pasta] = await db
      .insert(pastas)
      .values({
        empresaId,
        nome,
        parentId: input.parentId ?? null,
        escopo,
        proprietarioId: escopo === 'equipe' ? null : usuarioId,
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
  usuarioId: string,
): Promise<Pasta> {
  const papel = await atorDaPasta(usuarioId, empresaId)
  const pasta = await buscarPasta(id, empresaId)
  if (!editavelPor(pasta, usuarioId, papel)) throw new SemPermissaoPasta()
  try {
    const [atualizada] = await db
      .update(pastas)
      .set({ nome: nomeValido(nome), atualizadoEm: new Date() })
      .where(and(eq(pastas.id, id), eq(pastas.empresaId, empresaId)))
      .returning()
    return atualizada
  } catch (erro) {
    if (ehViolacaoUnica(erro)) throw new PastaDuplicada()
    throw erro
  }
}

export async function moverPasta(
  id: string,
  novoParentId: string | null,
  empresaId: string,
  usuarioId: string,
): Promise<Pasta> {
  const papel = await atorDaPasta(usuarioId, empresaId)
  const pasta = await buscarPasta(id, empresaId)
  if (!editavelPor(pasta, usuarioId, papel)) throw new SemPermissaoPasta()

  if (novoParentId) {
    if (novoParentId === id) throw new CicloPasta()
    const parent = await buscarPasta(novoParentId, empresaId)
    if (!visivelPara(parent, usuarioId)) throw new SemPermissaoPasta()
    if (parent.escopo !== pasta.escopo) throw new SemPermissaoPasta()
    if (await ehDescendente(novoParentId, id, empresaId)) throw new CicloPasta()
    const novaProfundidade = (await profundidadePasta(novoParentId, empresaId)) + 1
    const altura = await alturaSubarvore(id, empresaId)
    if (novaProfundidade + altura - 1 > MAX_PROFUNDIDADE_PASTA) {
      throw new LimiteProfundidade()
    }
  }

  const [atualizada] = await db
    .update(pastas)
    .set({ parentId: novoParentId, atualizadoEm: new Date() })
    .where(and(eq(pastas.id, id), eq(pastas.empresaId, empresaId)))
    .returning()
  return atualizada
}

export async function excluirPasta(
  id: string,
  empresaId: string,
  usuarioId: string,
): Promise<void> {
  const papel = await atorDaPasta(usuarioId, empresaId)
  const pasta = await buscarPasta(id, empresaId)
  if (!editavelPor(pasta, usuarioId, papel)) throw new SemPermissaoPasta()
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
  usuarioId: string,
): Promise<void> {
  const papel = await atorDaPasta(usuarioId, empresaId)
  if (papel === 'leitor') throw new SemPermissaoPasta()

  const [visita] = await db
    .select()
    .from(visitas)
    .where(and(eq(visitas.id, visitaId), eq(visitas.empresaId, empresaId)))
    .limit(1)
  if (!visita) throw new PastaNaoEncontrada()

  const podeGerirVisita =
    papel === 'proprietario' || papel === 'admin' || visita.criadoPor === usuarioId
  if (!podeGerirVisita) throw new SemPermissaoPasta()

  if (pastaId) {
    const pasta = await buscarPasta(pastaId, empresaId)
    if (pasta.escopo === 'pessoal') {
      if (pasta.proprietarioId !== usuarioId) throw new SemPermissaoPasta()
    } else if (!gestorDeEquipe(papel)) {
      throw new SemPermissaoPasta()
    }
  }

  const [atualizada] = await db
    .update(visitas)
    .set({ pastaId, atualizadoEm: new Date() })
    .where(and(eq(visitas.id, visitaId), eq(visitas.empresaId, empresaId)))
    .returning()
  await registrarVersao(atualizada, usuarioId)
}

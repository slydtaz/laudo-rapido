import { and, asc, eq, inArray } from 'drizzle-orm'

import { db } from '../db/client'
import { empresas, membrosOrganizacao, sessoes } from '../db/schema'
import { extrairTokenCookie, hashTokenSessao } from '../auth/session'
import { exigirGestor, type PapelMembro } from './service'

export type OrganizacaoDto = {
  id: string
  nome: string
  logoUrl: string | null
  emailAlertas: string | null
  papel: PapelMembro
  ativo: boolean
}

export class OrganizacaoInvalida extends Error {
  constructor(message = 'Dados da organização inválidos.') {
    super(message)
    this.name = 'OrganizacaoInvalida'
  }
}

export class OrganizacaoNaoEncontrada extends Error {
  constructor() {
    super('Organização não encontrada para este usuário.')
    this.name = 'OrganizacaoNaoEncontrada'
  }
}

function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
}

export async function listarOrganizacoes(
  usuarioId: string,
  ativaId: string,
): Promise<OrganizacaoDto[]> {
  const linhas = await db
    .select({
      id: empresas.id,
      nome: empresas.nome,
      logoUrl: empresas.logoUrl,
      emailAlertas: empresas.emailAlertas,
      papel: membrosOrganizacao.papel,
      criadoEm: membrosOrganizacao.criadoEm,
    })
    .from(membrosOrganizacao)
    .innerJoin(empresas, eq(empresas.id, membrosOrganizacao.empresaId))
    .where(
      and(
        eq(membrosOrganizacao.usuarioId, usuarioId),
        eq(membrosOrganizacao.statusMembro, 'ativo'),
      ),
    )
    .orderBy(asc(membrosOrganizacao.criadoEm), asc(empresas.nome))

  return linhas.map((linha) => ({
    id: linha.id,
    nome: linha.nome,
    logoUrl: linha.logoUrl,
    emailAlertas: linha.emailAlertas,
    papel: linha.papel as PapelMembro,
    ativo: linha.id === ativaId,
  }))
}

export async function criarOrganizacao(
  usuarioId: string,
  input: { nome: string; emailAlertas?: string | null },
): Promise<OrganizacaoDto> {
  const nome = input.nome.trim()
  if (nome.length < 1 || nome.length > 120) throw new OrganizacaoInvalida('Informe um nome de 1 a 120 caracteres.')
  const email = input.emailAlertas?.trim().toLowerCase() || null
  if (email && !emailValido(email)) throw new OrganizacaoInvalida('Informe um e-mail de alertas válido.')

  return db.transaction(async (tx) => {
    const [empresa] = await tx
      .insert(empresas)
      .values({ nome, emailAlertas: email })
      .returning()
    await tx.insert(membrosOrganizacao).values({
      empresaId: empresa.id,
      usuarioId,
      papel: 'proprietario',
      prioridade: 'alta',
      statusMembro: 'ativo',
    })
    return {
      id: empresa.id,
      nome: empresa.nome,
      logoUrl: empresa.logoUrl,
      emailAlertas: empresa.emailAlertas,
      papel: 'proprietario' as PapelMembro,
      ativo: false,
    }
  })
}

export async function trocarOrganizacao(
  req: Request,
  usuarioId: string,
  empresaId: string,
): Promise<void> {
  const [vinculo] = await db
    .select({ id: membrosOrganizacao.id })
    .from(membrosOrganizacao)
    .where(
      and(
        eq(membrosOrganizacao.usuarioId, usuarioId),
        eq(membrosOrganizacao.empresaId, empresaId),
        eq(membrosOrganizacao.statusMembro, 'ativo'),
      ),
    )
    .limit(1)
  if (!vinculo) throw new OrganizacaoNaoEncontrada()

  const token = extrairTokenCookie(req)
  if (!token) throw new OrganizacaoNaoEncontrada()

  const [atualizada] = await db
    .update(sessoes)
    .set({ empresaId })
    .where(
      and(
        inArray(sessoes.id, [hashTokenSessao(token), token]),
        eq(sessoes.usuarioId, usuarioId),
      ),
    )
    .returning({ id: sessoes.id })

  if (!atualizada) throw new OrganizacaoNaoEncontrada()
}

export async function atualizarEmailAlertas(
  empresaId: string,
  usuarioId: string,
  email: string | null,
): Promise<string | null> {
  await exigirGestor(usuarioId, empresaId)
  const normalizado = email?.trim().toLowerCase() || null
  if (normalizado && !emailValido(normalizado)) {
    throw new OrganizacaoInvalida('Informe um e-mail de alertas válido.')
  }
  const [atualizada] = await db
    .update(empresas)
    .set({ emailAlertas: normalizado })
    .where(eq(empresas.id, empresaId))
    .returning({ emailAlertas: empresas.emailAlertas })
  return atualizada?.emailAlertas ?? null
}

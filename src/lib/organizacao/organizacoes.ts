import { and, asc, eq, inArray, ne } from 'drizzle-orm'

import { db } from '../db/client'
import { extrairTokenCookie, hashTokenSessao } from '../auth/session'
import {
  empresas,
  membrosOrganizacao,
  modelosVisita,
  sessoes,
  usuarios,
  visitas,
} from '../db/schema'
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

export class OrganizacaoSemPermissao extends Error {
  constructor(message = 'Somente o proprietário pode excluir a organização.') {
    super(message)
    this.name = 'OrganizacaoSemPermissao'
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

async function outraOrganizacaoAtiva(
  usuarioId: string,
  empresaIdAtual: string,
): Promise<{ id: string; nome: string } | null> {
  const [outra] = await db
    .select({ id: empresas.id, nome: empresas.nome })
    .from(membrosOrganizacao)
    .innerJoin(empresas, eq(empresas.id, membrosOrganizacao.empresaId))
    .where(
      and(
        eq(membrosOrganizacao.usuarioId, usuarioId),
        eq(membrosOrganizacao.statusMembro, 'ativo'),
        ne(membrosOrganizacao.empresaId, empresaIdAtual),
      ),
    )
    .orderBy(asc(membrosOrganizacao.criadoEm))
    .limit(1)
  return outra ?? null
}

/**
 * Sai da organização atual: remove o vínculo, transfere a sessão para outra
 * organização ativa do usuário e nunca deixa a organização sem proprietário.
 */
export async function sairDaOrganizacao(
  usuarioId: string,
  empresaId: string,
): Promise<{ novaEmpresaId: string; novaEmpresaNome: string }> {
  const [vinculo] = await db
    .select({ papel: membrosOrganizacao.papel })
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

  if (vinculo.papel === 'proprietario') {
    const outrosProprietarios = await db
      .select({ usuarioId: membrosOrganizacao.usuarioId })
      .from(membrosOrganizacao)
      .where(
        and(
          eq(membrosOrganizacao.empresaId, empresaId),
          eq(membrosOrganizacao.papel, 'proprietario'),
          eq(membrosOrganizacao.statusMembro, 'ativo'),
          ne(membrosOrganizacao.usuarioId, usuarioId),
        ),
      )
    if (outrosProprietarios.length === 0) {
      throw new OrganizacaoInvalida(
        'Você é o último proprietário ativo. Transfira a propriedade ou exclua a organização.',
      )
    }
  }

  const outra = await outraOrganizacaoAtiva(usuarioId, empresaId)
  if (!outra) {
    throw new OrganizacaoInvalida(
      'Você precisa participar de outra organização ativa antes de sair desta.',
    )
  }

  await db.transaction(async (tx) => {
    await tx
      .delete(membrosOrganizacao)
      .where(
        and(
          eq(membrosOrganizacao.usuarioId, usuarioId),
          eq(membrosOrganizacao.empresaId, empresaId),
        ),
      )
    await tx
      .update(usuarios)
      .set({ empresaId: outra.id })
      .where(and(eq(usuarios.id, usuarioId), eq(usuarios.empresaId, empresaId)))
    await tx
      .update(sessoes)
      .set({ empresaId: outra.id })
      .where(and(eq(sessoes.usuarioId, usuarioId), eq(sessoes.empresaId, empresaId)))
  })

  return { novaEmpresaId: outra.id, novaEmpresaNome: outra.nome }
}

/**
 * Exclui a organização atual (somente proprietário, com nome confirmado).
 * Bloqueia enquanto houver outros membros ativos. Se for a única organização
 * do proprietário, a conta também é encerrada.
 */
export async function excluirOrganizacao(
  usuarioId: string,
  empresaId: string,
  confirmarNome: string,
): Promise<{ contaEncerrada: boolean; novaEmpresaId: string | null }> {
  const [empresa] = await db
    .select({ id: empresas.id, nome: empresas.nome })
    .from(empresas)
    .where(eq(empresas.id, empresaId))
    .limit(1)
  if (!empresa) throw new OrganizacaoNaoEncontrada()

  const [vinculo] = await db
    .select({ papel: membrosOrganizacao.papel })
    .from(membrosOrganizacao)
    .where(
      and(
        eq(membrosOrganizacao.usuarioId, usuarioId),
        eq(membrosOrganizacao.empresaId, empresaId),
        eq(membrosOrganizacao.statusMembro, 'ativo'),
      ),
    )
    .limit(1)
  if (!vinculo || vinculo.papel !== 'proprietario') {
    throw new OrganizacaoSemPermissao()
  }
  if (confirmarNome.trim() !== empresa.nome.trim()) {
    throw new OrganizacaoInvalida('Digite o nome exato da organização para confirmar.')
  }

  const outrosMembros = await db
    .select({ usuarioId: membrosOrganizacao.usuarioId })
    .from(membrosOrganizacao)
    .where(
      and(
        eq(membrosOrganizacao.empresaId, empresaId),
        eq(membrosOrganizacao.statusMembro, 'ativo'),
        ne(membrosOrganizacao.usuarioId, usuarioId),
      ),
    )
  if (outrosMembros.length > 0) {
    throw new OrganizacaoInvalida(
      'Remova ou transfira os outros membros ativos antes de excluir a organização.',
    )
  }

  const outrosUsuarios = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.empresaId, empresaId), ne(usuarios.id, usuarioId)))
  if (outrosUsuarios.length > 0) {
    throw new OrganizacaoInvalida(
      'Existem outras contas vinculadas diretamente a esta organização.',
    )
  }

  const outra = await outraOrganizacaoAtiva(usuarioId, empresaId)

  await db.transaction(async (tx) => {
    // Tabelas sem ON DELETE CASCADE em empresas.
    await tx.delete(visitas).where(eq(visitas.empresaId, empresaId))
    await tx.delete(modelosVisita).where(eq(modelosVisita.empresaId, empresaId))

    if (outra) {
      await tx
        .update(usuarios)
        .set({ empresaId: outra.id })
        .where(and(eq(usuarios.id, usuarioId), eq(usuarios.empresaId, empresaId)))
      await tx
        .update(sessoes)
        .set({ empresaId: outra.id })
        .where(and(eq(sessoes.usuarioId, usuarioId), eq(sessoes.empresaId, empresaId)))
    } else {
      await tx.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId))
      await tx.delete(usuarios).where(eq(usuarios.id, usuarioId))
    }

    await tx.delete(empresas).where(eq(empresas.id, empresaId))
  })

  return { contaEncerrada: !outra, novaEmpresaId: outra?.id ?? null }
}

import { createHash, randomBytes, randomInt } from 'node:crypto'

import { and, desc, eq } from 'drizzle-orm'

import { hashSenha } from '../auth/password'
import { db } from '../db/client'
import {
  convites,
  empresas,
  membrosOrganizacao,
  usuarios,
} from '../db/schema'
import { enfileirarEmail } from '../email/outbox'
import { registrarEvento } from './eventos'
import { exigirGestor, type PapelMembro } from './service'

export const CANAIS_CONVITE = ['email', 'link', 'codigo'] as const
export type CanalConvite = (typeof CANAIS_CONVITE)[number]

export const PAPEIS_CONVITE = ['admin', 'colaborador', 'leitor'] as const
export type PapelConvite = (typeof PAPEIS_CONVITE)[number]

export type StatusConvite = 'pendente' | 'aceito' | 'revogado' | 'expirado'

const VALIDADE_DIAS = 7
const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export class ConviteInvalido extends Error {
  constructor(message = 'Convite inválido.') {
    super(message)
    this.name = 'ConviteInvalido'
  }
}

export class ConviteNaoEncontrado extends Error {
  constructor() {
    super('Convite não encontrado.')
    this.name = 'ConviteNaoEncontrado'
  }
}

export class ConviteEmailDivergente extends Error {
  constructor() {
    super('Este convite pertence a outro e-mail. Entre com a conta convidada.')
    this.name = 'ConviteEmailDivergente'
  }
}

export class ConviteRequerLogin extends Error {
  constructor() {
    super('Já existe uma conta com este e-mail. Entre para aceitar o convite.')
    this.name = 'ConviteRequerLogin'
  }
}

export class PessoaJaMembro extends Error {
  constructor() {
    super('Esta pessoa já faz parte da organização.')
    this.name = 'PessoaJaMembro'
  }
}

export type ConviteDto = {
  id: string
  email: string | null
  papel: PapelConvite
  canal: CanalConvite
  status: StatusConvite
  mensagem: string | null
  criadoEm: string | null
  expiraEm: string
  aceitoEm: string | null
  criadoPorNome: string | null
}

export type ConvitePublico = {
  id: string
  empresaNome: string
  papel: PapelConvite
  canal: CanalConvite
  emailMascarado: string | null
  status: StatusConvite
  expiraEm: string
  precisaConta: boolean
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function normalizarEmail(email: string): string {
  return email.trim().toLowerCase()
}

function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
}

function papelValido(valor: string): PapelConvite {
  return (PAPEIS_CONVITE as readonly string[]).includes(valor)
    ? (valor as PapelConvite)
    : 'colaborador'
}

function statusEfetivo(linha: {
  status: string
  expiraEm: Date
}): StatusConvite {
  if (linha.status === 'pendente' && linha.expiraEm.getTime() <= Date.now()) {
    return 'expirado'
  }
  if (linha.status === 'aceito' || linha.status === 'revogado' || linha.status === 'expirado') {
    return linha.status
  }
  return 'pendente'
}

function mascararEmail(email: string): string {
  const [local, dominio] = email.split('@')
  if (!dominio) return '***'
  const inicio = local.slice(0, 1)
  return `${inicio}***@${dominio}`
}

function gerarCodigo(): string {
  let codigo = ''
  for (let indice = 0; indice < 6; indice += 1) {
    codigo += ALFABETO_CODIGO[randomInt(0, ALFABETO_CODIGO.length)]
  }
  return codigo
}

function conviteDto(linha: {
  id: string
  email: string | null
  papel: string
  canal: string
  status: string
  mensagem: string | null
  criadoEm: Date | null
  expiraEm: Date
  aceitoEm: Date | null
  criadoPorNome?: string | null
}): ConviteDto {
  return {
    id: linha.id,
    email: linha.email,
    papel: papelValido(linha.papel),
    canal: (CANAIS_CONVITE as readonly string[]).includes(linha.canal)
      ? (linha.canal as CanalConvite)
      : 'email',
    status: statusEfetivo({ status: linha.status, expiraEm: linha.expiraEm }),
    mensagem: linha.mensagem,
    criadoEm: linha.criadoEm?.toISOString() ?? null,
    expiraEm: linha.expiraEm.toISOString(),
    aceitoEm: linha.aceitoEm?.toISOString() ?? null,
    criadoPorNome: linha.criadoPorNome ?? null,
  }
}

async function buscarPendentePorToken(token: string) {
  if (!token || token.length > 200) return null
  const [linha] = await db
    .select()
    .from(convites)
    .where(eq(convites.tokenHash, hashToken(token)))
    .limit(1)
  if (!linha) return null
  if (linha.status === 'pendente' && linha.expiraEm.getTime() <= Date.now()) {
    await db
      .update(convites)
      .set({ status: 'expirado' })
      .where(and(eq(convites.id, linha.id), eq(convites.status, 'pendente')))
    return null
  }
  return linha.status === 'pendente' ? linha : null
}

export async function criarConvite(
  empresaId: string,
  atorId: string,
  origem: string,
  input: {
    canal: CanalConvite
    email?: string | null
    papel: PapelConvite
    mensagem?: string | null
  },
): Promise<{ convite: ConviteDto; token: string; codigo: string | null; link: string }> {
  await exigirGestor(atorId, empresaId)

  if (!(CANAIS_CONVITE as readonly string[]).includes(input.canal)) {
    throw new ConviteInvalido('Canal de convite inválido.')
  }
  if (!(PAPEIS_CONVITE as readonly string[]).includes(input.papel)) {
    throw new ConviteInvalido('Papel de convite inválido.')
  }

  const mensagem = input.mensagem?.trim() || null
  if (mensagem && mensagem.length > 280) {
    throw new ConviteInvalido('A mensagem deve ter no máximo 280 caracteres.')
  }

  let email: string | null = null
  if (input.canal === 'email') {
    email = normalizarEmail(input.email ?? '')
    if (!emailValido(email)) throw new ConviteInvalido('Informe um e-mail válido.')
  }

  if (email) {
    const [membro] = await db
      .select({ id: membrosOrganizacao.id })
      .from(membrosOrganizacao)
      .innerJoin(usuarios, eq(usuarios.id, membrosOrganizacao.usuarioId))
      .where(
        and(
          eq(membrosOrganizacao.empresaId, empresaId),
          eq(usuarios.email, email),
          eq(membrosOrganizacao.statusMembro, 'ativo'),
        ),
      )
      .limit(1)
    if (membro) throw new PessoaJaMembro()

    const [pendente] = await db
      .select({ id: convites.id })
      .from(convites)
      .where(
        and(
          eq(convites.empresaId, empresaId),
          eq(convites.email, email),
          eq(convites.status, 'pendente'),
        ),
      )
      .limit(1)
    if (pendente) {
      throw new ConviteInvalido('Já existe um convite pendente para este e-mail.')
    }
  }

  const token = randomBytes(32).toString('base64url')
  const codigo = input.canal === 'codigo' ? gerarCodigo() : null
  const expiraEm = new Date(Date.now() + VALIDADE_DIAS * 24 * 60 * 60 * 1000)

  const [criado] = await db
    .insert(convites)
    .values({
      empresaId,
      email,
      papel: input.papel,
      canal: input.canal,
      tokenHash: hashToken(token),
      codigoHash: codigo ? hashToken(codigo) : null,
      mensagem,
      expiraEm,
      criadoPor: atorId,
    })
    .returning()

  const link = `${origem.replace(/\/$/, '')}/convite/${token}`

  await registrarEvento({
    empresaId,
    tipo: 'convite.criado',
    atorId,
    entidadeId: criado.id,
    titulo: email ? `Convite para ${email}` : 'Convite por link criado',
    detalhe: `Papel inicial: ${input.papel}`,
  })

  if (email) {
    const [empresa] = await db
      .select({ nome: empresas.nome })
      .from(empresas)
      .where(eq(empresas.id, empresaId))
      .limit(1)
    await enfileirarEmail({
      empresaId,
      destinatario: email,
      assunto: `Convite para ${empresa?.nome ?? 'a organização'}`,
      corpo: [
        `Você foi convidado para participar de ${empresa?.nome ?? 'uma organização'} no LaudoRápido.`,
        `Papel inicial: ${input.papel}.`,
        mensagem ? `Mensagem: ${mensagem}` : '',
        `Aceite pelo link: ${link}`,
        codigo ? `Código: ${codigo}` : '',
        `O convite expira em ${VALIDADE_DIAS} dias.`,
      ]
        .filter(Boolean)
        .join('\n'),
      tipo: 'convite',
    })
  }

  return { convite: conviteDto(criado), token, codigo, link }
}

export async function listarConvites(
  empresaId: string,
  atorId: string,
): Promise<ConviteDto[]> {
  await exigirGestor(atorId, empresaId)

  const linhas = await db
    .select({
      id: convites.id,
      email: convites.email,
      papel: convites.papel,
      canal: convites.canal,
      status: convites.status,
      mensagem: convites.mensagem,
      criadoEm: convites.criadoEm,
      expiraEm: convites.expiraEm,
      aceitoEm: convites.aceitoEm,
      criadoPorNome: usuarios.nome,
    })
    .from(convites)
    .leftJoin(usuarios, eq(usuarios.id, convites.criadoPor))
    .where(eq(convites.empresaId, empresaId))
    .orderBy(desc(convites.criadoEm))

  return linhas.map(conviteDto)
}

export async function revogarConvite(
  id: string,
  empresaId: string,
  atorId: string,
): Promise<void> {
  await exigirGestor(atorId, empresaId)

  const [revogado] = await db
    .update(convites)
    .set({ status: 'revogado' })
    .where(
      and(
        eq(convites.id, id),
        eq(convites.empresaId, empresaId),
        eq(convites.status, 'pendente'),
      ),
    )
    .returning({ id: convites.id, email: convites.email })

  if (!revogado) throw new ConviteNaoEncontrado()

  await registrarEvento({
    empresaId,
    tipo: 'convite.revogado',
    atorId,
    entidadeId: id,
    titulo: revogado.email
      ? `Convite para ${revogado.email} revogado`
      : 'Convite por link revogado',
  })
}

export async function convitePorToken(token: string): Promise<ConvitePublico | null> {
  if (!token || token.length > 200) return null
  const [linha] = await db
    .select({
      id: convites.id,
      email: convites.email,
      papel: convites.papel,
      canal: convites.canal,
      status: convites.status,
      expiraEm: convites.expiraEm,
      empresaNome: empresas.nome,
    })
    .from(convites)
    .innerJoin(empresas, eq(empresas.id, convites.empresaId))
    .where(eq(convites.tokenHash, hashToken(token)))
    .limit(1)

  if (!linha) return null

  const status = statusEfetivo({ status: linha.status, expiraEm: linha.expiraEm })
  let precisaConta = false
  if (status === 'pendente' && linha.canal === 'email' && linha.email) {
    const [existente] = await db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(eq(usuarios.email, linha.email))
      .limit(1)
    precisaConta = !existente
  }

  return {
    id: linha.id,
    empresaNome: linha.empresaNome,
    papel: papelValido(linha.papel),
    canal: (CANAIS_CONVITE as readonly string[]).includes(linha.canal)
      ? (linha.canal as CanalConvite)
      : 'email',
    emailMascarado: linha.email ? mascararEmail(linha.email) : null,
    status,
    expiraEm: linha.expiraEm.toISOString(),
    precisaConta,
  }
}

async function confirmarAceite(
  conviteId: string,
  empresaId: string,
  usuarioId: string,
  papel: PapelConvite,
): Promise<void> {
  const [usuario] = await db
    .select({ email: usuarios.email })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .limit(1)

  await db.transaction(async (tx) => {
    const [existente] = await tx
      .select({ papel: membrosOrganizacao.papel })
      .from(membrosOrganizacao)
      .where(
        and(
          eq(membrosOrganizacao.empresaId, empresaId),
          eq(membrosOrganizacao.usuarioId, usuarioId),
        ),
      )
      .limit(1)

    if (existente) {
      const ordem: Record<string, number> = {
        leitor: 0,
        colaborador: 1,
        admin: 2,
        proprietario: 3,
      }
      const papelFinal =
        (ordem[existente.papel] ?? 0) > (ordem[papel] ?? 0)
          ? existente.papel
          : papel

      await tx
        .update(membrosOrganizacao)
        .set({
          statusMembro: 'ativo',
          papel: papelFinal,
        })
        .where(
          and(
            eq(membrosOrganizacao.empresaId, empresaId),
            eq(membrosOrganizacao.usuarioId, usuarioId),
          ),
        )
    } else {
      await tx.insert(membrosOrganizacao).values({
        empresaId,
        usuarioId,
        papel,
        prioridade: 'media',
        statusMembro: 'ativo',
      })
    }

    await tx
      .update(convites)
      .set({ status: 'aceito', aceitoEm: new Date(), aceitoPor: usuarioId })
      .where(eq(convites.id, conviteId))
  })

  await registrarEvento({
    empresaId,
    tipo: 'convite.aceito',
    atorId: usuarioId,
    entidadeId: conviteId,
    titulo: `${usuario?.email ?? 'Pessoa'} entrou na organização`,
    detalhe: `Papel inicial: ${papel}`,
  })
}

export async function aceitarConvite(
  token: string,
  usuarioId: string,
): Promise<{ empresaId: string; papel: PapelConvite }> {
  const convite = await buscarPendentePorToken(token)
  if (!convite) throw new ConviteInvalido('Convite inválido ou expirado.')

  const [usuario] = await db
    .select({ email: usuarios.email })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .limit(1)
  if (!usuario) throw new ConviteInvalido('Conta não encontrada.')

  if (convite.email && convite.email !== usuario.email.toLowerCase()) {
    throw new ConviteEmailDivergente()
  }

  await confirmarAceite(
    convite.id,
    convite.empresaId,
    usuarioId,
    papelValido(convite.papel),
  )
  return { empresaId: convite.empresaId, papel: papelValido(convite.papel) }
}

export async function aceitarConviteCriandoConta(
  token: string,
  input: { nome: string; senha: string },
): Promise<{ usuarioId: string; empresaId: string; papel: PapelConvite }> {
  const convite = await buscarPendentePorToken(token)
  if (!convite) throw new ConviteInvalido('Convite inválido ou expirado.')
  if (convite.canal !== 'email' || !convite.email) {
    throw new ConviteRequerLogin()
  }

  const [existente] = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(eq(usuarios.email, convite.email))
    .limit(1)
  if (existente) throw new ConviteRequerLogin()

  const nome = input.nome.trim()
  if (nome.length < 1 || nome.length > 120) {
    throw new ConviteInvalido('Informe seu nome (1 a 120 caracteres).')
  }
  if (input.senha.length < 8) {
    throw new ConviteInvalido('A senha precisa ter pelo menos 8 caracteres.')
  }

  const senhaHash = await hashSenha(input.senha)
  const papel = papelValido(convite.papel)

  const usuarioId = await db.transaction(async (tx) => {
    const [usuario] = await tx
      .insert(usuarios)
      .values({
        empresaId: convite.empresaId,
        email: convite.email!,
        nome,
        senhaHash,
        emailVerificadoEm: new Date(),
        papel,
        prioridade: 'media',
        statusMembro: 'ativo',
      })
      .returning({ id: usuarios.id })

    await tx.insert(membrosOrganizacao).values({
      empresaId: convite.empresaId,
      usuarioId: usuario.id,
      papel,
      prioridade: 'media',
      statusMembro: 'ativo',
    })

    await tx
      .update(convites)
      .set({ status: 'aceito', aceitoEm: new Date(), aceitoPor: usuario.id })
      .where(eq(convites.id, convite.id))

    return usuario.id
  })

  await registrarEvento({
    empresaId: convite.empresaId,
    tipo: 'convite.aceito',
    atorId: usuarioId,
    entidadeId: convite.id,
    titulo: `${nome} entrou na organização`,
    detalhe: `Papel inicial: ${papel}`,
  })

  return { usuarioId, empresaId: convite.empresaId, papel }
}

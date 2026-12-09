import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import {
  convites,
  emailsOutbox,
  empresas,
  eventosOrganizacao,
  membrosOrganizacao,
  usuarios,
} from '../src/lib/db/schema'
import {
  aceitarConvite,
  aceitarConviteCriandoConta,
  aceitarConvitePorCodigo,
  convitePorToken,
  ConviteEmailDivergente,
  ConviteInvalido,
  criarConvite,
  listarConvites,
  PessoaJaMembro,
  revogarConvite,
} from '../src/lib/organizacao/convites'
import { SemPermissaoOrganizacao } from '../src/lib/organizacao/service'

let empresaId = ''
let proprietarioId = ''
let colaboradorId = ''
let existenteId = ''
let suspensoId = ''

async function prepararOrganizacao() {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Org Convites' }).returning()
  empresaId = empresa.id

  const [proprietario] = await db
    .insert(usuarios)
    .values({
      empresaId,
      email: 'dono@example.local',
      nome: 'Dono',
      papel: 'proprietario',
      statusMembro: 'ativo',
    })
    .returning()
  proprietarioId = proprietario.id
  await db.insert(membrosOrganizacao).values({
    empresaId,
    usuarioId: proprietario.id,
    papel: 'proprietario',
    statusMembro: 'ativo',
  })

  const [colaborador] = await db
    .insert(usuarios)
    .values({
      empresaId,
      email: 'colaborador@example.local',
      nome: 'Colaborador',
      papel: 'colaborador',
      statusMembro: 'ativo',
    })
    .returning()
  colaboradorId = colaborador.id
  await db.insert(membrosOrganizacao).values({
    empresaId,
    usuarioId: colaborador.id,
    papel: 'colaborador',
    statusMembro: 'ativo',
  })

  // Conta existente, mas ainda sem vínculo com esta organização.
  const [existente] = await db
    .insert(usuarios)
    .values({
      empresaId,
      email: 'convidado-existente@example.local',
      nome: 'Convidado Existente',
      papel: 'colaborador',
      statusMembro: 'ativo',
    })
    .returning()
  existenteId = existente.id

  const [suspenso] = await db
    .insert(usuarios)
    .values({
      empresaId,
      email: 'suspenso@example.local',
      nome: 'Suspenso',
      papel: 'colaborador',
      statusMembro: 'suspenso',
    })
    .returning()
  suspensoId = suspenso.id
  await db.insert(membrosOrganizacao).values({
    empresaId,
    usuarioId: suspenso.id,
    papel: 'colaborador',
    statusMembro: 'suspenso',
  })
}

beforeEach(prepararOrganizacao)
afterEach(() => setBancoAtivo(undefined))

describe('convites de organização', () => {
  it('cria convite por e-mail, enfileira e-mail e mascara o endereço', async () => {
    const criado = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'email',
      email: 'NOVO@example.local',
      papel: 'colaborador',
      mensagem: 'Bem-vindo',
    })

    expect(criado.link).toContain('/convite/')
    expect(criado.codigo).toBeNull()
    expect(criado.convite.email).toBe('novo@example.local')
    expect(criado.convite.status).toBe('pendente')

    const [linha] = await db.select().from(convites).where(eq(convites.id, criado.convite.id))
    expect(linha.tokenHash).not.toBe(criado.token)

    const [email] = await db.select().from(emailsOutbox)
    expect(email.destinatario).toBe('novo@example.local')
    expect(email.corpo).toContain(criado.link)
    expect(email.status).toBe('pendente')

    const publico = await convitePorToken(criado.token)
    expect(publico?.empresaNome).toBe('Org Convites')
    expect(publico?.emailMascarado).toBe('n***@example.local')
    expect(publico?.precisaConta).toBe(true)
    expect(publico?.status).toBe('pendente')

    const eventos = await db.select().from(eventosOrganizacao)
    expect(eventos.some((evento) => evento.tipo === 'convite.criado')).toBe(true)
  })

  it('aceita convite criando conta e vínculo ativo', async () => {
    const criado = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'email',
      email: 'pessoa-nova@example.local',
      papel: 'leitor',
    })

    const aceite = await aceitarConviteCriandoConta(criado.token, {
      nome: 'Pessoa Nova',
      senha: 'senha-forte-123',
    })

    expect(aceite.empresaId).toBe(empresaId)
    expect(aceite.papel).toBe('leitor')

    const [usuario] = await db
      .select()
      .from(usuarios)
      .where(eq(usuarios.email, 'pessoa-nova@example.local'))
    expect(usuario.nome).toBe('Pessoa Nova')
    expect(usuario.emailVerificadoEm).not.toBeNull()

    const [vinculo] = await db
      .select()
      .from(membrosOrganizacao)
      .where(eq(membrosOrganizacao.usuarioId, usuario.id))
    expect(vinculo.statusMembro).toBe('ativo')
    expect(vinculo.papel).toBe('leitor')

    const [linha] = await db.select().from(convites).where(eq(convites.id, criado.convite.id))
    expect(linha.status).toBe('aceito')
    expect(linha.aceitoPor).toBe(usuario.id)

    expect(await convitePorToken(criado.token)).toMatchObject({ status: 'aceito' })
    await expect(
      aceitarConviteCriandoConta(criado.token, { nome: 'Outra', senha: 'senha-forte-123' }),
    ).rejects.toBeInstanceOf(ConviteInvalido)
  })

  it('aceita convite para conta existente e exige o e-mail correto', async () => {
    const criado = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'email',
      email: 'convidado-existente@example.local',
      papel: 'admin',
    })

    await expect(aceitarConvite(criado.token, proprietarioId)).rejects.toBeInstanceOf(
      ConviteEmailDivergente,
    )

    const aceite = await aceitarConvite(criado.token, existenteId)
    expect(aceite.papel).toBe('admin')

    const [vinculo] = await db
      .select()
      .from(membrosOrganizacao)
      .where(eq(membrosOrganizacao.usuarioId, existenteId))
    expect(vinculo.papel).toBe('admin')
    expect(vinculo.statusMembro).toBe('ativo')
  })

  it('não rebaixa proprietário ao aceitar convite de outro papel', async () => {
    const criado = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'email',
      email: 'temporario@example.local',
      papel: 'leitor',
    })
    // Simula um convite emitido antes de a pessoa virar proprietária.
    await db
      .update(convites)
      .set({ email: 'dono@example.local' })
      .where(eq(convites.id, criado.convite.id))

    await aceitarConvite(criado.token, proprietarioId)

    const [vinculo] = await db
      .select()
      .from(membrosOrganizacao)
      .where(eq(membrosOrganizacao.usuarioId, proprietarioId))
    expect(vinculo.papel).toBe('proprietario')
  })

  it('aceita convite por código e é idempotente', async () => {
    const criado = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'codigo',
      papel: 'colaborador',
    })
    expect(criado.codigo).toMatch(/^[A-Z2-9]{6}$/)

    const aceite = await aceitarConvitePorCodigo(criado.codigo!, existenteId)
    expect(aceite.empresaId).toBe(empresaId)
    expect(aceite.papel).toBe('colaborador')

    const [vinculo] = await db
      .select()
      .from(membrosOrganizacao)
      .where(eq(membrosOrganizacao.usuarioId, existenteId))
    expect(vinculo.statusMembro).toBe('ativo')

    await expect(
      aceitarConvitePorCodigo(criado.codigo!, existenteId),
    ).rejects.toBeInstanceOf(ConviteInvalido)
  })

  it('permite novo convite depois que o anterior expira', async () => {
    const antigo = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'email',
      email: 'expirado@example.local',
      papel: 'leitor',
    })
    await db
      .update(convites)
      .set({ expiraEm: new Date(Date.now() - 1000) })
      .where(eq(convites.id, antigo.convite.id))

    const novo = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'email',
      email: 'expirado@example.local',
      papel: 'leitor',
    })
    expect(novo.convite.id).not.toBe(antigo.convite.id)
  })

  it('bloqueia convite para pessoa suspensa', async () => {
    await expect(
      criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
        canal: 'email',
        email: 'suspenso@example.local',
        papel: 'leitor',
      }),
    ).rejects.toBeInstanceOf(PessoaJaMembro)
  })

  it('lista, revoga e impede novo convite para quem já é membro', async () => {
    const criado = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'link',
      papel: 'colaborador',
    })

    const lista = await listarConvites(empresaId, proprietarioId)
    expect(lista).toHaveLength(1)
    expect(lista[0].canal).toBe('link')

    await revogarConvite(criado.convite.id, empresaId, proprietarioId)
    const [linha] = await db.select().from(convites).where(eq(convites.id, criado.convite.id))
    expect(linha.status).toBe('revogado')
    expect((await convitePorToken(criado.token))?.status).toBe('revogado')

    await expect(
      criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
        canal: 'email',
        email: 'colaborador@example.local',
        papel: 'leitor',
      }),
    ).rejects.toBeInstanceOf(PessoaJaMembro)
  })

  it('bloqueia convite por quem não é gestor', async () => {
    await expect(
      criarConvite(empresaId, colaboradorId, 'http://localhost:3000', {
        canal: 'link',
        papel: 'leitor',
      }),
    ).rejects.toBeInstanceOf(SemPermissaoOrganizacao)
  })

  it('marca convite vencido como expirado e recusa o aceite', async () => {
    const criado = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'link',
      papel: 'leitor',
    })

    await db
      .update(convites)
      .set({ expiraEm: new Date(Date.now() - 1000) })
      .where(eq(convites.id, criado.convite.id))

    expect((await convitePorToken(criado.token))?.status).toBe('expirado')
    await expect(
      aceitarConvite(criado.token, colaboradorId),
    ).rejects.toBeInstanceOf(ConviteInvalido)
  })

  it('gera código curto de 6 caracteres para o canal código', async () => {
    const criado = await criarConvite(empresaId, proprietarioId, 'http://localhost:3000', {
      canal: 'codigo',
      papel: 'leitor',
    })

    expect(criado.codigo).toMatch(/^[A-Z2-9]{6}$/)
    expect(criado.convite.canal).toBe('codigo')
  })
})

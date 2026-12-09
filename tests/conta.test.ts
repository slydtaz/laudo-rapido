import { eq, sql } from 'drizzle-orm'
import { afterEach, describe, expect, it } from 'vitest'

import {
  atualizarNome,
  criarContaComSenha,
  redefinirSenha,
  redefinirSenhaPorCodigo,
  reenviarVerificacao,
  solicitarRedefinicao,
  verificarEmail,
  verificarEmailPorCodigo,
} from '../src/lib/auth/conta'
import { listarLinksDemo } from '../src/lib/auth/email'
import { hashSenha, verificarSenha } from '../src/lib/auth/password'
import { consumirToken, criarToken, criarTokenComCooldown } from '../src/lib/auth/tokens'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, sessoes, tokensAuth, usuarios } from '../src/lib/db/schema'

afterEach(() => setBancoAtivo(undefined))

async function usuarioComSenha(email = 'existente@exemplo.local') {
  const banco = await criarBancoTeste()
  setBancoAtivo(banco)
  const [empresa] = await db.insert(empresas).values({ nome: 'Empresa Base' }).returning()
  const [usuario] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa.id,
      email,
      senhaHash: await hashSenha('senha-antiga-123'),
    })
    .returning()
  return { banco, usuario }
}

async function comFalhaNaAtualizacao<T>(fn: () => Promise<T>): Promise<T> {
  await db.execute(sql`
    CREATE FUNCTION falha_proposital() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'falha injetada no teste';
    END;
    $$ LANGUAGE plpgsql
  `)
  await db.execute(sql`
    CREATE TRIGGER falha_atualizacao_usuario
    BEFORE UPDATE ON usuarios
    FOR EACH ROW EXECUTE FUNCTION falha_proposital()
  `)
  try {
    return await fn()
  } finally {
    await db.execute(sql`DROP TRIGGER IF EXISTS falha_atualizacao_usuario ON usuarios`)
    await db.execute(sql`DROP FUNCTION IF EXISTS falha_proposital()`)
  }
}

describe('conta: registro, verificação e recuperação', () => {
  it('normaliza o e-mail e cria empresa e usuário com verificação pendente', async () => {
    setBancoAtivo(await criarBancoTeste())

    const resultado = await criarContaComSenha({
      nome: 'Ana',
      empresa: 'Climatizar',
      email: '  Ana@Exemplo.com ',
      senha: 'senha-forte-123',
    })

    expect(resultado.ok).toBe(true)
    if (!resultado.ok) return
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, resultado.usuarioId))
    expect(usuario.email).toBe('ana@exemplo.com')
    expect(usuario.senhaHash).toBeTruthy()
    expect(usuario.emailVerificadoEm).toBeNull()
    expect(usuario.nome).toBe('Ana')
    expect(usuario.papel).toBe('proprietario')
    const [empresa] = await db.select().from(empresas).where(eq(empresas.id, usuario.empresaId))
    expect(empresa.nome).toBe('Climatizar')
    expect(resultado.envio.modo).toBe('demo')
  })

  it('atualiza o nome do técnico sem alterar o nome da empresa', async () => {
    const { usuario } = await usuarioComSenha()
    await atualizarNome(usuario.id, 'Novo Nome')

    const [atualizado] = await db.select().from(usuarios).where(eq(usuarios.id, usuario.id))
    const [empresa] = await db.select().from(empresas).where(eq(empresas.id, usuario.empresaId))
    expect(atualizado.nome).toBe('Novo Nome')
    expect(empresa.nome).toBe('Empresa Base')
  })

  it('recusa senha curta e e-mail duplicado sem criar empresa', async () => {
    setBancoAtivo(await criarBancoTeste())
    const base = {
      nome: 'Ana',
      empresa: 'Climatizar',
      email: 'ana@exemplo.com',
      senha: 'senha-forte-123',
    }

    await expect(criarContaComSenha({ ...base, senha: 'curta' })).resolves.toEqual({
      ok: false,
      erro: 'A senha precisa ter pelo menos 8 caracteres.',
    })

    await expect(criarContaComSenha(base)).resolves.toMatchObject({ ok: true })
    await expect(criarContaComSenha({ ...base, email: 'ANA@exemplo.com' })).resolves.toEqual({
      ok: false,
      erro: 'E-mail já cadastrado.',
    })
    expect(await db.select().from(empresas)).toHaveLength(1)
  })

  it('verifica o e-mail uma única vez', async () => {
    const { usuario } = await usuarioComSenha()
    const token = await criarToken(usuario.id, 'verificar_email')

    await expect(verificarEmail(token)).resolves.toEqual({ ok: true })
    const [verificado] = await db.select().from(usuarios).where(eq(usuarios.id, usuario.id))
    expect(verificado.emailVerificadoEm).toBeInstanceOf(Date)
    await expect(verificarEmail(token)).resolves.toEqual({
      ok: false,
      erro: 'Link inválido ou expirado.',
    })
  })

  it('verifica o e-mail pelo código de 6 dígitos', async () => {
    const { usuario } = await usuarioComSenha('codigo@exemplo.local')
    const emitido = await criarTokenComCooldown(usuario.id, 'verificar_email')
    expect(emitido).not.toBeNull()
    expect(emitido?.codigo).toMatch(/^\d{6}$/)

    await expect(
      verificarEmailPorCodigo('codigo@exemplo.local', emitido!.codigo),
    ).resolves.toEqual({ ok: true })
    const [verificado] = await db.select().from(usuarios).where(eq(usuarios.id, usuario.id))
    expect(verificado.emailVerificadoEm).toBeInstanceOf(Date)
    await expect(
      verificarEmailPorCodigo('codigo@exemplo.local', emitido!.codigo),
    ).resolves.toEqual({ ok: false, erro: 'Código inválido ou expirado.' })
  })

  it('redefine a senha, consome o token e encerra as sessões', async () => {
    const { usuario } = await usuarioComSenha()
    const token = await criarToken(usuario.id, 'redefinir_senha')
    await db.insert(sessoes).values({
      id: 'sessao-antiga',
      usuarioId: usuario.id,
      empresaId: usuario.empresaId,
      expiraEm: new Date(Date.now() + 60_000),
    })

    await expect(redefinirSenha(token, 'senha-nova-123')).resolves.toEqual({ ok: true })
    const [atualizado] = await db.select().from(usuarios).where(eq(usuarios.id, usuario.id))
    expect(await verificarSenha('senha-nova-123', atualizado.senhaHash!)).toBe(true)
    expect(await verificarSenha('senha-antiga-123', atualizado.senhaHash!)).toBe(false)
    expect(await db.select().from(sessoes)).toHaveLength(0)
    await expect(redefinirSenha(token, 'outra-senha-123')).resolves.toEqual({
      ok: false,
      erro: 'Link inválido ou expirado.',
    })
  })

  it('redefine a senha pelo código e encerra as sessões', async () => {
    const { usuario } = await usuarioComSenha('reset-codigo@exemplo.local')
    const emitido = await criarTokenComCooldown(usuario.id, 'redefinir_senha')
    expect(emitido).not.toBeNull()
    await db.insert(sessoes).values({
      id: 'sessao-codigo',
      usuarioId: usuario.id,
      empresaId: usuario.empresaId,
      expiraEm: new Date(Date.now() + 60_000),
    })

    await expect(
      redefinirSenhaPorCodigo('reset-codigo@exemplo.local', emitido!.codigo, 'senha-nova-123'),
    ).resolves.toEqual({ ok: true })
    const [atualizado] = await db.select().from(usuarios).where(eq(usuarios.id, usuario.id))
    expect(await verificarSenha('senha-nova-123', atualizado.senhaHash!)).toBe(true)
    expect(await db.select().from(sessoes)).toHaveLength(0)
    await expect(
      redefinirSenhaPorCodigo('reset-codigo@exemplo.local', emitido!.codigo, 'outra-senha-123'),
    ).resolves.toEqual({ ok: false, erro: 'Código inválido ou expirado.' })
  })

  it('o reenvio usa o e-mail normalizado da conta no link emitido', async () => {
    await usuarioComSenha('reenviar@exemplo.local')

    const envio = await reenviarVerificacao('  REENVIAR@exemplo.local  ')
    expect(envio).not.toBeNull()
    if (!envio || envio.modo !== 'demo') return
    expect(envio.codigo).toMatch(/^\d{6}$/)
    const link = listarLinksDemo().find((item) => item.token === envio.token)
    expect(link?.tipo).toBe('verificar_email')
    expect(link?.email).toBe('reenviar@exemplo.local')
    expect(link?.codigo).toBe(envio.codigo)
  })

  it('não emite token para e-mail inexistente', async () => {
    setBancoAtivo(await criarBancoTeste())

    await expect(solicitarRedefinicao('ninguém@exemplo.local')).resolves.toBeNull()
    await expect(reenviarVerificacao('ninguém@exemplo.local')).resolves.toBeNull()
    expect(await db.select().from(tokensAuth)).toHaveLength(0)
  })

  it('não queima o token de redefinição se a gravação falhar depois do consumo', async () => {
    const { usuario } = await usuarioComSenha()
    const token = await criarToken(usuario.id, 'redefinir_senha')

    await expect(
      comFalhaNaAtualizacao(() => redefinirSenha(token, 'senha-nova-123')),
    ).rejects.toThrow()

    await expect(consumirToken(token, 'redefinir_senha')).resolves.toBe(usuario.id)
  })

  it('não queima o token de verificação se a gravação falhar depois do consumo', async () => {
    const { usuario } = await usuarioComSenha()
    const token = await criarToken(usuario.id, 'verificar_email')

    await expect(comFalhaNaAtualizacao(() => verificarEmail(token))).rejects.toThrow()

    await expect(consumirToken(token, 'verificar_email')).resolves.toBe(usuario.id)
  })

  it('devolve erro amigável se o banco recusar o e-mail por concorrência', async () => {
    setBancoAtivo(await criarBancoTeste())
    await db.execute(sql`
      CREATE FUNCTION duplicado_proposital() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'duplicate key value violates unique constraint' USING ERRCODE = '23505';
      END;
      $$ LANGUAGE plpgsql
    `)
    await db.execute(sql`
      CREATE TRIGGER duplicado_usuario
      BEFORE INSERT ON usuarios
      FOR EACH ROW EXECUTE FUNCTION duplicado_proposital()
    `)
    try {
      await expect(
        criarContaComSenha({
          nome: 'Ana',
          empresa: 'Climatizar',
          email: 'raca@exemplo.local',
          senha: 'senha-forte-123',
        }),
      ).resolves.toEqual({ ok: false, erro: 'E-mail já cadastrado.' })
    } finally {
      await db.execute(sql`DROP TRIGGER IF EXISTS duplicado_usuario ON usuarios`)
      await db.execute(sql`DROP FUNCTION IF EXISTS duplicado_proposital()`)
    }
  })
})

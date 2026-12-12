import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { acessoOuErro } from '../src/lib/auth/acesso'
import { lerPerfil } from '../src/lib/auth/conta'
import { criarSessao, lerSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, membrosOrganizacao, usuarios } from '../src/lib/db/schema'
import {
  atualizarEmailAlertas,
  criarOrganizacao,
  listarOrganizacoes,
  OrganizacaoInvalida,
  trocarOrganizacao,
} from '../src/lib/organizacao/organizacoes'
import { listarMembros, papelDoUsuario, atualizarMembro } from '../src/lib/organizacao/service'

const EMAIL_ORIGINAL = process.env.EMAIL_PERMITIDO

beforeEach(() => {
  process.env.EMAIL_PERMITIDO = 'multi@exemplo.local'
})

afterEach(() => {
  setBancoAtivo(undefined)
  if (EMAIL_ORIGINAL === undefined) delete process.env.EMAIL_PERMITIDO
  else process.env.EMAIL_PERMITIDO = EMAIL_ORIGINAL
})

async function cenario() {
  setBancoAtivo(await criarBancoTeste())
  const [empresaA] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
  const [usuario] = await db
    .insert(usuarios)
    .values({
      empresaId: empresaA.id,
      email: 'multi@exemplo.local',
      nome: 'Multi',
      papel: 'proprietario',
    })
    .returning()
  await db.insert(membrosOrganizacao).values({
    empresaId: empresaA.id,
    usuarioId: usuario.id,
    papel: 'proprietario',
    prioridade: 'alta',
    statusMembro: 'ativo',
  })
  return { empresaA, usuario }
}

describe('múltiplas organizações', () => {
  it('cria organização, vincula o criador como proprietário e lista as duas', async () => {
    const { empresaA, usuario } = await cenario()
    const empresaB = await criarOrganizacao(usuario.id, {
      nome: 'Empresa B',
      emailAlertas: 'alertas@empresa-b.com',
    })

    expect(empresaB.papel).toBe('proprietario')
    const lista = await listarOrganizacoes(usuario.id, empresaA.id)
    expect(lista).toHaveLength(2)
    expect(lista.find((org) => org.id === empresaA.id)?.ativo).toBe(true)
    expect(lista.find((org) => org.id === empresaB.id)?.emailAlertas).toBe(
      'alertas@empresa-b.com',
    )
    const membrosB = await listarMembros(empresaB.id)
    expect(membrosB).toHaveLength(1)
    expect(membrosB[0].id).toBe(usuario.id)
    expect(membrosB[0].papel).toBe('proprietario')
  })

  it('troca a sessão para outra organização e o gate resolve o novo tenant', async () => {
    const { empresaA, usuario } = await cenario()
    const empresaB = await criarOrganizacao(usuario.id, { nome: 'Empresa B' })
    const token = await criarSessao(usuario.id, empresaA.id)
    const req = new Request('http://localhost/', {
      headers: { cookie: `sessao=${token}` },
    })

    await trocarOrganizacao(req, usuario.id, empresaB.id)
    await expect(lerSessao(req)).resolves.toEqual({
      usuarioId: usuario.id,
      empresaId: empresaB.id,
    })
    const resultado = await acessoOuErro(req)
    expect('acesso' in resultado).toBe(true)
    if ('acesso' in resultado) {
      expect(resultado.acesso.empresaId).toBe(empresaB.id)
    }
  })

  it('permite trocar apenas para vínculo ativo do próprio usuário', async () => {
    const { empresaA, usuario } = await cenario()
    const [outraEmpresa] = await db.insert(empresas).values({ nome: 'Sem vínculo' }).returning()
    const token = await criarSessao(usuario.id, empresaA.id)
    const req = new Request('http://localhost/', {
      headers: { cookie: `sessao=${token}` },
    })

    await expect(
      trocarOrganizacao(req, usuario.id, outraEmpresa.id),
    ).rejects.toThrow('Organização não encontrada')
  })

  it('salva e-mail de alertas só para gestor e reflete no perfil ativo', async () => {
    const { empresaA, usuario } = await cenario()
    await atualizarEmailAlertas(empresaA.id, usuario.id, 'ALERTAS@EMPRESA-A.COM')

    const perfil = await lerPerfil(usuario.id, empresaA.id)
    expect(perfil?.emailAlertas).toBe('alertas@empresa-a.com')

    const [colaborador] = await db
      .insert(usuarios)
      .values({
        empresaId: empresaA.id,
        email: 'colab@exemplo.local',
        nome: 'Colaborador',
        papel: 'colaborador',
      })
      .returning()
    await db.insert(membrosOrganizacao).values({
      empresaId: empresaA.id,
      usuarioId: colaborador.id,
      papel: 'colaborador',
      statusMembro: 'ativo',
    })

    await expect(
      atualizarEmailAlertas(empresaA.id, colaborador.id, 'x@empresa.com'),
    ).rejects.toThrow('Somente proprietários e administradores')
    await expect(
      criarOrganizacao(usuario.id, { nome: 'X', emailAlertas: 'invalido' }),
    ).rejects.toBeInstanceOf(OrganizacaoInvalida)
  })

  it('atualiza papel do vínculo sem alterar a organização principal do usuário', async () => {
    const { empresaA, usuario } = await cenario()
    const [colaborador] = await db
      .insert(usuarios)
      .values({
        empresaId: empresaA.id,
        email: 'colab2@exemplo.local',
        nome: 'Colaborador',
        papel: 'colaborador',
      })
      .returning()
    await db.insert(membrosOrganizacao).values({
      empresaId: empresaA.id,
      usuarioId: colaborador.id,
      papel: 'colaborador',
      statusMembro: 'ativo',
    })

    const [antes] = await db.select().from(usuarios).where(eq(usuarios.id, colaborador.id))
    expect(antes.empresaId).toBe(empresaA.id)

    await atualizarMembro(colaborador.id, empresaA.id, usuario.id, { papel: 'leitor' })
    await expect(papelDoUsuario(colaborador.id, empresaA.id)).resolves.toBe('leitor')
  })
})

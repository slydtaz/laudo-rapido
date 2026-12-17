import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import * as admin from '../src/lib/admin/store'
import { hashIpAdmin } from '../src/lib/admin/ip'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { adminTentativas } from '../src/lib/db/schema'
import * as relatos from '../src/lib/relatos/store'
import { eq } from 'drizzle-orm'

const ADMIN_STORE_ORIGINAL = process.env.ADMIN_STORE_DIR
const ADMIN_SECRET_ORIGINAL = process.env.ADMIN_SESSION_SECRET

beforeEach(async () => {
  delete process.env.ADMIN_STORE_DIR
  process.env.ADMIN_SESSION_SECRET = 's'.repeat(64)
  setBancoAtivo(await criarBancoTeste())
})

afterEach(() => {
  setBancoAtivo(undefined)
  if (ADMIN_STORE_ORIGINAL === undefined) delete process.env.ADMIN_STORE_DIR
  else process.env.ADMIN_STORE_DIR = ADMIN_STORE_ORIGINAL
  if (ADMIN_SECRET_ORIGINAL === undefined) delete process.env.ADMIN_SESSION_SECRET
  else process.env.ADMIN_SESSION_SECRET = ADMIN_SECRET_ORIGINAL
})

describe('store do admin em Postgres', () => {
  it('grava eventos com deduplicação e lista em ordem decrescente', async () => {
    await admin.registrarEventoAdmin(
      { tipo: 'login-falha', severidade: 'alto', ip: '203.0.113.10', detalhe: 'senha errada' },
      60,
    )
    await admin.registrarEventoAdmin(
      { tipo: 'login-falha', severidade: 'alto', ip: '203.0.113.10', detalhe: 'repetido' },
      60,
    )
    await admin.registrarEventoAdmin({
      tipo: 'secret-sonda',
      ip: '198.51.100.7',
      detalhe: 'sondagem /.env',
    })

    const eventos = await admin.listarEventosAdmin(10)
    expect(eventos).toHaveLength(2)
    expect(eventos[0].tipo).toBe('secret-sonda')
    expect(eventos[0].categoria).toBeTruthy()
    expect(eventos[0].criadoEm).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(eventos.some((evento) => evento.tipo === 'login-falha')).toBe(true)
  })

  it('bloqueia, lista e desbloqueia IPs e ignora bloqueio expirado', async () => {
    const permanente = await admin.bloquearIpAdmin({
      ip: '203.0.113.20',
      motivo: 'abuso',
      horas: null,
      criadoPor: 'admin',
    })
    expect(permanente.expiraEm).toBeNull()
    expect(await admin.ipBloqueadoAdmin('203.0.113.20')).toBe(true)
    expect((await admin.listarBloqueiosAdmin()).map((b) => b.ipMascara)).toContain('203.0.113.x')

    const expirado = await admin.bloquearIpAdmin({
      ip: '203.0.113.21',
      motivo: 'curto',
      horas: -1,
      criadoPor: 'admin',
    })
    expect(await admin.ipBloqueadoAdmin('203.0.113.21')).toBe(false)
    expect((await admin.listarBloqueiosAdmin()).some((b) => b.ipHash === expirado.ipHash)).toBe(false)

    await admin.desbloquearIpAdmin(permanente.ipHash)
    expect(await admin.ipBloqueadoAdmin('203.0.113.20')).toBe(false)
  })

  it('bloqueia pelo hash da auditoria sem precisar do IP completo', async () => {
    const ip = '203.0.113.77'
    const ipHash = hashIpAdmin(ip)
    const bloqueio = await admin.bloquearIpHashAdmin({
      ipHash,
      ipMascara: '203.0.113.x',
      motivo: 'Bloqueio pela auditoria',
      horas: 24,
      criadoPor: 'admin',
    })
    expect(bloqueio.ipHash).toBe(ipHash)
    expect(await admin.ipBloqueadoAdmin(ip)).toBe(true)
    await admin.desbloquearIpAdmin(ipHash)
    expect(await admin.ipBloqueadoAdmin(ip)).toBe(false)
  })

  it('revoga sessão admin até expirar e renova o registro', async () => {
    const futuro = new Date(Date.now() + 60_000).toISOString()
    const passado = new Date(Date.now() - 60_000).toISOString()
    await admin.revogarSessaoAdmin('jti-1', futuro)
    expect(await admin.sessaoRevogadaAdmin('jti-1')).toBe(true)
    expect(await admin.sessaoRevogadaAdmin('outro')).toBe(false)
    await admin.revogarSessaoAdmin('jti-1', passado)
    expect(await admin.sessaoRevogadaAdmin('jti-1')).toBe(false)
  })

  it('limita tentativas de senha admin a 8 e limpa o contador', async () => {
    const ipHash = hashIpAdmin('203.0.113.30')
    expect(await admin.podeTentarSenhaAdmin(ipHash)).toBe(true)
    for (let i = 0; i < 8; i++) {
      await admin.registrarFalhaSenhaAdmin(ipHash)
    }
    expect(await admin.podeTentarSenhaAdmin(ipHash)).toBe(false)
    await admin.limparTentativasSenhaAdmin(ipHash)
    expect(await admin.podeTentarSenhaAdmin(ipHash)).toBe(true)
    expect(await db.select().from(adminTentativas).where(eq(adminTentativas.ipHash, ipHash))).toHaveLength(0)
  })
})

describe('store de relatos em Postgres', () => {
  it('cria, lista, atualiza status e status de e-mail', async () => {
    const criado = await relatos.criarRelato({
      categoria: 'melhoria',
      titulo: 'Melhorar relatório',
      descricao: 'Seria bom incluir um resumo no topo do laudo.',
      pagina: '/visitas/nova',
      contato: 'autor@exemplo.com',
      autorEmail: 'autor@exemplo.com',
      empresaId: null,
      userAgent: 'Teste/1.0',
    })
    expect(criado.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(criado.status).toBe('novo')
    expect(criado.emailStatus).toBe('pendente')

    const lista = await relatos.listarRelatos()
    expect(lista).toHaveLength(1)
    expect(lista[0].titulo).toBe('Melhorar relatório')

    await relatos.atualizarEmailRelato(criado.id, 'falhou', 'Webhook respondeu 503.')
    const atualizadoEmail = (await relatos.listarRelatos())[0]
    expect(atualizadoEmail.emailStatus).toBe('falhou')
    expect(atualizadoEmail.emailErro).toContain('503')

    const resolvido = await relatos.atualizarStatusRelato(criado.id, 'resolvido')
    expect(resolvido?.status).toBe('resolvido')
    expect(await relatos.atualizarStatusRelato('nao-existe', 'arquivado')).toBeNull()
  })
})

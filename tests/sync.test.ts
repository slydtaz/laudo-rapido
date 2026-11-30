import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { and, eq } from 'drizzle-orm'
import sharp from 'sharp'

const mocks = vi.hoisted(() => ({
  salvarFoto: vi.fn(),
  salvarAssinatura: vi.fn(),
}))

vi.mock('../src/lib/storage/client', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/lib/storage/client')>()
  return { ...original, salvarFoto: mocks.salvarFoto, salvarAssinatura: mocks.salvarAssinatura }
})

import { POST as postSync } from '../src/app/api/v1/visitas/sync/route'
import { COOKIE_SESSAO, criarSessao } from '../src/lib/auth/session'
import { sincronizarLote } from '../src/lib/visita/sync'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { listarVisitas, ModeloNaoEncontrado } from '../src/lib/visita/service'
import { TAMANHO_MAXIMO_FOTO_BYTES, TamanhoMidiaExcedido } from '../src/lib/storage/client'
import { assinaturas, empresas, fotos, modelosVisita, usuarios, visitas } from '../src/lib/db/schema'

beforeEach(() => {
  mocks.salvarFoto.mockReset()
  mocks.salvarAssinatura.mockReset()
})

afterEach(() => setBancoAtivo(undefined))

const base = {
  clientId: '22222222-2222-4222-8222-222222222222',
  dados: { cliente: 'Oficina Brasil', tipo: 'Elétrica', observacoes: 'OK' },
  capturadoEm: new Date('2026-11-17T08:30:00Z'),
  fotos: [],
}

describe('sincronização', () => {
  it('rejeita lote com campo extra, sem inserir visitas e com 400', async () => {
    const emailPermitidoOriginal = process.env.EMAIL_PERMITIDO
    process.env.EMAIL_PERMITIDO = 'macedoartur1250@gmail.com'
    try {
      setBancoAtivo(await criarBancoTeste())
      const [empresa] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
      const [usuario] = await db
        .insert(usuarios)
        .values({ empresaId: empresa.id, email: 'macedoartur1250@gmail.com' })
        .returning()
      const token = await criarSessao(usuario.id, empresa.id)

      const req = new Request('http://localhost/api/v1/visitas/sync', {
        method: 'POST',
        headers: {
          cookie: `${COOKIE_SESSAO}=${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify([
          {
            clientId: base.clientId,
            dados: base.dados,
            capturadoEm: base.capturadoEm.toISOString(),
            empresaId: empresa.id,
          },
        ]),
      })

      const resposta = await postSync(req)
      expect(resposta.status).toBe(400)
      expect(await db.select().from(visitas)).toHaveLength(0)
    } finally {
      if (emailPermitidoOriginal === undefined) {
        delete process.env.EMAIL_PERMITIDO
      } else {
        process.env.EMAIL_PERMITIDO = emailPermitidoOriginal
      }
    }
  })

  it('é idempotente, preserva capturado_em e devolve o token nas duplicatas', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresa] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
    const r1 = await sincronizarLote([base], empresa.id)
    const r2 = await sincronizarLote([base], empresa.id)
    const lista = await listarVisitas(empresa.id)

    expect(r1.criadas).toBe(1)
    expect(r1.duplicadas).toBe(0)
    expect(r2.criadas).toBe(0)
    expect(r2.duplicadas).toBe(1)
    expect(r1.entregas).toHaveLength(1)
    expect(r2.entregas).toHaveLength(1)
    expect(r1.entregas[0].clientId).toBe(base.clientId)
    expect(r1.entregas[0].visitaId).toBe(lista[0].id)
    expect(r1.entregas[0].token).toBe(lista[0].token)
    expect(r2.entregas[0]).toEqual(r1.entregas[0])
    expect(lista[0].capturadoEm.toISOString()).toBe('2026-11-17T08:30:00.000Z')
  })

  it('rejeita referências duplicadas ao mesmo blob multipart', async () => {
    const emailPermitidoOriginal = process.env.EMAIL_PERMITIDO
    process.env.EMAIL_PERMITIDO = 'macedoartur1250@gmail.com'
    try {
      setBancoAtivo(await criarBancoTeste())
      const [empresa] = await db.insert(empresas).values({ nome: 'Empresa multipart' }).returning()
      const [usuario] = await db
        .insert(usuarios)
        .values({ empresaId: empresa.id, email: 'macedoartur1250@gmail.com' })
        .returning()
      const token = await criarSessao(usuario.id, empresa.id)
      const form = new FormData()
      const capturadoEm = '2026-11-17T08:30:00.000Z'
      form.set('lote', JSON.stringify([{
        clientId: '88888888-8888-4888-8888-888888888888',
        dados: base.dados,
        capturadoEm,
        fotos: [
          { campo: 'foto_0', capturadoEm },
          { campo: 'foto_0', capturadoEm },
        ],
      }]))
      form.set('foto_0', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }))

      const resposta = await postSync(new Request('http://localhost/api/v1/visitas/sync', {
        method: 'POST',
        headers: { cookie: `${COOKIE_SESSAO}=${token}` },
        body: form,
      }))

      expect(resposta.status).toBe(400)
      expect(mocks.salvarFoto).not.toHaveBeenCalled()
      expect(await db.select().from(visitas)).toHaveLength(0)
    } finally {
      if (emailPermitidoOriginal === undefined) delete process.env.EMAIL_PERMITIDO
      else process.env.EMAIL_PERMITIDO = emailPermitidoOriginal
    }
  })

  it('rejeita modelo de outro tenant na sincronização antes de inserir visita', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresaA] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
    const [empresaB] = await db.insert(empresas).values({ nome: 'Empresa B' }).returning()
    const [modeloB] = await db
      .insert(modelosVisita)
      .values({ empresaId: empresaB.id, nome: 'Modelo da Empresa B', campos: [] })
      .returning()

    await expect(
      sincronizarLote(
        [{
          ...base,
          clientId: '99999999-9999-4999-8999-999999999999',
          modeloId: modeloB.id,
        }],
        empresaA.id,
      ),
    ).rejects.toBeInstanceOf(ModeloNaoEncontrado)

    expect(await db.select().from(visitas)).toHaveLength(0)
  })

  it('devolve 404 na API quando o modelo pertence a outra empresa', async () => {
    const emailPermitidoOriginal = process.env.EMAIL_PERMITIDO
    process.env.EMAIL_PERMITIDO = 'macedoartur1250@gmail.com'
    try {
      setBancoAtivo(await criarBancoTeste())
      const [empresaA] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
      const [empresaB] = await db.insert(empresas).values({ nome: 'Empresa B' }).returning()
      const [usuario] = await db
        .insert(usuarios)
        .values({
          empresaId: empresaA.id,
          email: 'macedoartur1250@gmail.com',
          emailVerificadoEm: new Date(),
        })
        .returning()
      const [modeloB] = await db
        .insert(modelosVisita)
        .values({ empresaId: empresaB.id, nome: 'Modelo privado B', campos: [] })
        .returning()
      const token = await criarSessao(usuario.id, empresaA.id)

      const resposta = await postSync(new Request('http://localhost/api/v1/visitas/sync', {
        method: 'POST',
        headers: {
          cookie: `${COOKIE_SESSAO}=${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify([{
          clientId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          dados: base.dados,
          capturadoEm: base.capturadoEm.toISOString(),
          modeloId: modeloB.id,
        }]),
      }))

      expect(resposta.status).toBe(404)
      expect(await resposta.json()).toEqual({ erro: 'Modelo de visita não encontrado.' })
      expect(await db.select().from(visitas)).toHaveLength(0)
    } finally {
      if (emailPermitidoOriginal === undefined) delete process.env.EMAIL_PERMITIDO
      else process.env.EMAIL_PERMITIDO = emailPermitidoOriginal
    }
  })

  it('rejeita arquivo acima do limite antes de chamar o storage', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresa] = await db.insert(empresas).values({ nome: 'Empresa com mídia' }).returning()
    const clientId = '66666666-6666-4666-8666-666666666666'
    const item = {
      ...base,
      clientId,
      fotos: [{
        blob: new Blob([new Uint8Array(TAMANHO_MAXIMO_FOTO_BYTES + 1)], { type: 'image/png' }),
        capturadoEm: new Date('2026-11-17T09:15:00Z'),
      }],
    }

    await expect(sincronizarLote([item], empresa.id)).rejects.toBeInstanceOf(TamanhoMidiaExcedido)
    expect(mocks.salvarFoto).not.toHaveBeenCalled()
    expect(await db.select().from(visitas).where(eq(visitas.empresaId, empresa.id))).toHaveLength(0)
  })

  it('faz rollback quando o upload falha e conclui na nova tentativa', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresa] = await db.insert(empresas).values({ nome: 'Empresa com mídia' }).returning()
    const clientId = '55555555-5555-4555-8555-555555555555'
    const item = {
      clientId,
      dados: { cliente: 'Oficina Brasil', tipo: 'Elétrica', observacoes: 'Com foto' },
      capturadoEm: new Date('2026-11-17T08:30:00Z'),
      fotos: [
        {
          blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
          capturadoEm: new Date('2026-11-17T09:15:00Z'),
        },
      ],
    }
    const onde = and(eq(visitas.empresaId, empresa.id), eq(visitas.clientId, clientId))

    mocks.salvarFoto.mockRejectedValueOnce(new Error('R2 indisponível'))
    await expect(sincronizarLote([item], empresa.id)).rejects.toThrow('R2 indisponível')
    expect(await db.select().from(visitas).where(onde)).toHaveLength(0)

    mocks.salvarFoto.mockResolvedValue('visitas/v-1/fotos/foto.png')
    const resultado = await sincronizarLote([item], empresa.id)
    expect(resultado.criadas).toBe(1)
    expect(resultado.duplicadas).toBe(0)

    const [visita] = await db.select().from(visitas).where(onde)
    expect(visita).toBeDefined()
    const fotosSalvas = await db.select().from(fotos).where(eq(fotos.visitaId, visita.id))
    expect(fotosSalvas).toHaveLength(1)
    expect(fotosSalvas[0].url).toBe('visitas/v-1/fotos/foto.png')
    expect(fotosSalvas[0].capturadoEm.toISOString()).toBe('2026-11-17T09:15:00.000Z')
    expect(await db.select().from(assinaturas).where(eq(assinaturas.visitaId, visita.id))).toHaveLength(0)
    expect(mocks.salvarFoto).toHaveBeenCalledTimes(2)
  })

  it('normaliza a assinatura offline com DPR alto e transparência', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresa] = await db.insert(empresas).values({ nome: 'Empresa com assinatura' }).returning()
    const clientId = '77777777-7777-4777-8777-777777777777'

    const pngAlto = await sharp({
      create: {
        width: 2400,
        height: 800,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 0 },
      },
    })
      .png()
      .toBuffer()

    const item = {
      clientId,
      dados: { cliente: 'Padaria Central', tipo: 'HVAC', observacoes: 'Assinado' },
      capturadoEm: new Date('2026-11-17T08:30:00Z'),
      fotos: [],
      assinatura: new Blob([pngAlto], { type: 'image/png' }),
    }
    mocks.salvarAssinatura.mockResolvedValue('visitas/v-1/assinatura.png')

    const resultado = await sincronizarLote([item], empresa.id)
    expect(resultado.criadas).toBe(1)
    expect(mocks.salvarAssinatura).toHaveBeenCalledTimes(1)

    const enviado = mocks.salvarAssinatura.mock.calls[0][1] as Buffer
    const meta = await sharp(enviado).metadata()
    expect(meta.width).toBeLessThanOrEqual(1200)
    expect(meta.height).toBeLessThanOrEqual(400)
    expect(meta.hasAlpha).toBe(false)
    expect(enviado.subarray(1, 4).toString()).toBe('PNG')

    const [visita] = await db
      .select()
      .from(visitas)
      .where(and(eq(visitas.empresaId, empresa.id), eq(visitas.clientId, clientId)))
    const assinaturasSalvas = await db
      .select()
      .from(assinaturas)
      .where(eq(assinaturas.visitaId, visita.id))
    expect(assinaturasSalvas).toHaveLength(1)
    expect(assinaturasSalvas[0].url).toBe('visitas/v-1/assinatura.png')
  })
})

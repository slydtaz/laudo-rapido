import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { enviarLink, listarLinksDemo, montarHtmlEmail, montarLink } from '../src/lib/auth/email'

const ambienteOriginal = process.env.NODE_ENV
const webhookOriginal = process.env.EMAIL_WEBHOOK_URL
const appUrlOriginal = process.env.APP_URL

beforeEach(() => {
  process.env.APP_URL = 'https://app.example'
})

afterEach(() => {
  process.env.NODE_ENV = ambienteOriginal
  if (webhookOriginal === undefined) {
    delete process.env.EMAIL_WEBHOOK_URL
  } else {
    process.env.EMAIL_WEBHOOK_URL = webhookOriginal
  }
  if (appUrlOriginal === undefined) {
    delete process.env.APP_URL
  } else {
    process.env.APP_URL = appUrlOriginal
  }
  vi.unstubAllGlobals()
})

describe('remetente de links de autenticação', () => {
  it('monta a URL de cada fluxo a partir do token', () => {
    expect(montarLink('verificar_email', 'abc')).toBe('/verificar-email?token=abc')
    expect(montarLink('redefinir_senha', 'xyz')).toBe('/redefinir-senha?token=xyz')
  })

  it('monta HTML com botão, link absoluto e código em destaque', () => {
    const html = montarHtmlEmail({
      tipo: 'verificar_email',
      link: 'https://app.example/verificar-email?token=abc',
      codigo: '123456',
      email: 'a@b.com',
    })

    expect(html).toContain('https://app.example/verificar-email?token=abc')
    expect(html).toContain('123456')
    expect(html).toContain('Verificar e-mail')
    expect(html).toContain('Ou use o código')
  })

  it('devolve link e código em modo demo fora de produção', async () => {
    process.env.NODE_ENV = 'test'
    delete process.env.EMAIL_WEBHOOK_URL

    await expect(
      enviarLink({
        tipo: 'verificar_email',
        token: 'tok-123',
        codigo: '123456',
        email: 'a@b.com',
      }),
    ).resolves.toEqual({
      modo: 'demo',
      link: 'https://app.example/verificar-email?token=tok-123',
      token: 'tok-123',
      codigo: '123456',
    })

    const demo = listarLinksDemo().find((item) => item.token === 'tok-123')
    expect(demo?.codigo).toBe('123456')
    expect(demo?.html).toContain('123456')
  })

  it('envia link, código e HTML ao webhook, sem o token bruto em campo próprio', async () => {
    process.env.NODE_ENV = 'test'
    process.env.EMAIL_WEBHOOK_URL = 'https://email.example/enviar'
    const buscar = vi.fn().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', buscar)

    const resultado = await enviarLink({
      tipo: 'redefinir_senha',
      token: 'segredo-456',
      codigo: '654321',
      email: 'usuario@exemplo.local',
    })

    expect(resultado).toEqual({ modo: 'webhook' })
    expect(buscar).toHaveBeenCalledTimes(1)
    const corpo = JSON.parse((buscar.mock.calls[0][1] as RequestInit).body as string)
    expect(corpo).toMatchObject({
      para: 'usuario@exemplo.local',
      assunto: 'Redefina sua senha no LaudoRápido',
      link: 'https://app.example/redefinir-senha?token=segredo-456',
      codigo: '654321',
    })
    expect(corpo.html).toContain('654321')
    expect(corpo.texto).toContain('654321')
    expect(corpo).not.toHaveProperty('token')
  })

  it('tenta o webhook novamente antes de considerar a entrega concluída', async () => {
    process.env.NODE_ENV = 'test'
    process.env.EMAIL_WEBHOOK_URL = 'https://email.example/enviar'
    const buscar = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', buscar)

    await expect(
      enviarLink({
        tipo: 'verificar_email',
        token: 'tok-retry',
        codigo: '123456',
        email: 'retry@exemplo.local',
      }),
    ).resolves.toEqual({ modo: 'webhook' })
    expect(buscar).toHaveBeenCalledTimes(2)
  })

  it('falha silenciosamente em produção sem webhook', async () => {
    process.env.NODE_ENV = 'production'
    delete process.env.EMAIL_WEBHOOK_URL

    await expect(
      enviarLink({
        tipo: 'verificar_email',
        token: 'tok-789',
        codigo: '789012',
        email: 'a@b.com',
      }),
    ).resolves.toEqual({ modo: 'silencioso' })
  })

  it('mantém a caixa demo visível depois que o módulo é recarregado', async () => {
    process.env.NODE_ENV = 'test'
    delete process.env.EMAIL_WEBHOOK_URL

    await enviarLink({
      tipo: 'redefinir_senha',
      token: 'tok-compartilhado-entre-bundles',
      codigo: '345678',
      email: 'caixa@exemplo.local',
    })

    vi.resetModules()
    const moduloRecarregado = await import('../src/lib/auth/email')
    expect(
      moduloRecarregado
        .listarLinksDemo()
        .some((item) => item.token === 'tok-compartilhado-entre-bundles'),
    ).toBe(true)
  })
})

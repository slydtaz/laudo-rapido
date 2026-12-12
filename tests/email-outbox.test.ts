import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { emailsOutbox } from '../src/lib/db/schema'
import { despacharPendentes } from '../src/lib/email/despachar'
import { enfileirarEmail } from '../src/lib/email/outbox'

beforeEach(async () => {
  setBancoAtivo(await criarBancoTeste())
  process.env.EMAIL_WEBHOOK_URL = 'https://webhook.example/email'
})

afterEach(() => {
  setBancoAtivo(undefined)
  delete process.env.EMAIL_WEBHOOK_URL
  vi.unstubAllGlobals()
})

describe('despacho do outbox de e-mails', () => {
  it('entrega pendentes e marca como enviado', async () => {
    await enfileirarEmail({
      destinatario: 'a@example.local',
      assunto: 'Convite',
      corpo: 'Acesse https://app.example/convite/abc',
      tipo: 'convite',
    })
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const resultado = await despacharPendentes()

    expect(resultado).toEqual({ enviados: 1, falhas: 0, ignorado: false })
    expect(fetchMock).toHaveBeenCalledOnce()
    const envio = JSON.parse(
      (fetchMock.mock.calls[0][1] as RequestInit).body as string,
    ) as { para: string; link: string }
    expect(envio.para).toBe('a@example.local')
    expect(envio.link).toBe('https://app.example/convite/abc')
    const [linha] = await db.select().from(emailsOutbox)
    expect(linha.status).toBe('enviado')
    expect(linha.enviadoEm).not.toBeNull()
  })

  it('marca falha e incrementa tentativas quando o webhook recusa', async () => {
    await enfileirarEmail({
      destinatario: 'b@example.local',
      assunto: 'Alerta',
      corpo: 'Corpo',
      tipo: 'alerta_laudo',
    })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('erro', { status: 502 })),
    )

    const resultado = await despacharPendentes()

    expect(resultado).toEqual({ enviados: 0, falhas: 1, ignorado: false })
    const [linha] = await db.select().from(emailsOutbox)
    expect(linha.status).toBe('falhou')
    expect(linha.tentativas).toBe(1)
    expect(linha.ultimoErro).toContain('502')
  })

  it('não consome o outbox sem webhook configurado', async () => {
    delete process.env.EMAIL_WEBHOOK_URL
    await enfileirarEmail({
      destinatario: 'c@example.local',
      assunto: 'Sem provedor',
      corpo: 'Corpo',
      tipo: 'convite',
    })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const resultado = await despacharPendentes()

    expect(resultado).toEqual({ enviados: 0, falhas: 0, ignorado: true })
    expect(fetchMock).not.toHaveBeenCalled()
    const [linha] = await db.select().from(emailsOutbox)
    expect(linha.status).toBe('pendente')
  })

  it('tenta novamente um e-mail falho antes do limite de 3 tentativas', async () => {
    await enfileirarEmail({
      destinatario: 'd@example.local',
      assunto: 'Retentativa',
      corpo: 'Corpo',
      tipo: 'convite',
    })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('erro', { status: 500 })),
    )
    await despacharPendentes()

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('ok', { status: 200 })),
    )
    const resultado = await despacharPendentes()

    expect(resultado).toEqual({ enviados: 1, falhas: 0, ignorado: false })
    const [linha] = await db.select().from(emailsOutbox)
    expect(linha.status).toBe('enviado')
    expect(linha.tentativas).toBe(1)
  })

  it('apaga o corpo com token depois da terceira falha definitiva', async () => {
    await enfileirarEmail({
      destinatario: 'e@example.local',
      assunto: 'Convite',
      corpo: 'Aceite em https://app.example/convite/token-secreto',
      tipo: 'convite',
    })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('erro', { status: 500 })),
    )

    await despacharPendentes()
    await despacharPendentes()
    await despacharPendentes()

    const [linha] = await db.select().from(emailsOutbox)
    expect(linha.status).toBe('falhou')
    expect(linha.tentativas).toBe(3)
    expect(linha.corpo).toBe('')
    expect(linha.ultimoErro).toContain('500')
  })
})

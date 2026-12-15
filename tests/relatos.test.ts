import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  destinoRelatos,
  enviarRelatoPorEmail,
  montarMensagemRelato,
} from '../src/lib/relatos/email'
import type { Relato } from '../src/lib/relatos/store'

const original = { ...process.env }

function restaurarEnv() {
  for (const chave of Object.keys(process.env)) {
    if (!(chave in original)) delete process.env[chave]
  }
  Object.assign(process.env, original)
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  restaurarEnv()
})

const relatoBase: Relato = {
  id: 'proto-123',
  categoria: 'erro',
  status: 'novo',
  titulo: 'Falha <b>ao salvar</b>',
  descricao: 'Linha 1\nLinha <script>alert(1)</script>',
  pagina: '/laudos',
  contato: 'contato@exemplo.com',
  autorEmail: 'autor@exemplo.com',
  empresaId: null,
  userAgent: 'Agente/1.0',
  criadoEm: '2026-12-14T18:00:00.000Z',
  emailStatus: 'pendente',
  emailErro: null,
}

describe('mensagem de e-mail do relato', () => {
  it('escapa HTML, inclui os dados e monta o assunto', () => {
    process.env.RELATOS_EMAIL = '  Destino@Exemplo.com '
    const mensagem = montarMensagemRelato(relatoBase)
    expect(mensagem.para).toBe('destino@exemplo.com')
    expect(mensagem.assunto).toContain('[LaudoRápido · Erro]')
    expect(mensagem.assunto).toContain('Falha')
    expect(mensagem.corpoHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(mensagem.corpoHtml).not.toContain('<script>')
    expect(mensagem.corpoHtml).toContain('Linha 1<br>')
    expect(mensagem.corpoTexto).toContain('Protocolo: proto-123')
    expect(mensagem.corpoTexto).toContain('Página: /laudos')
    expect(mensagem.corpoTexto).toContain('=== PARA HUMANOS ===')
    expect(mensagem.corpoTexto).toContain('=== AGENT_FEEDBACK_V1 (machine-readable) ===')
    const jsonTexto = mensagem.corpoTexto
      .split('=== AGENT_FEEDBACK_V1 (machine-readable) ===')[1]
      .split('=== END_AGENT_FEEDBACK_V1 ===')[0]
      .trim()
    const agente = JSON.parse(jsonTexto) as Record<string, unknown>
    expect(agente.schema).toBe('laudo-rapido.feedback.v1')
    expect(agente.id).toBe('proto-123')
    expect(agente.category).toBe('bug')
    expect(agente.priority_hint).toBe('high')
    expect(agente.page).toBe('/laudos')
    expect((agente.reporter as Record<string, unknown>).contact).toBe('contato@exemplo.com')
    expect((agente.triage as Record<string, unknown>).needs_reply).toBe(true)
    expect(mensagem.corpoHtml).toContain('data-agent-feedback="v1"')
    expect(mensagem.corpoHtml).toContain('AGENT_FEEDBACK_V1')
    expect(mensagem.corpoHtml).toContain('&quot;schema&quot;: &quot;laudo-rapido.feedback.v1&quot;')
    expect(mensagem.corpoAgente).toBe(JSON.stringify(mensagem.agente, null, 2))
  })

  it('usa o destino padrão quando nada está configurado', () => {
    delete process.env.RELATOS_EMAIL
    delete process.env.EMAIL_PERMITIDO
    expect(destinoRelatos()).toBe('macedoartur1250@gmail.com')
  })
})

describe('envio do relato por e-mail', () => {
  it('POSTa no webhook dedicado com os campos esperados', async () => {
    process.env.RELATOS_EMAIL = 'destino@exemplo.com'
    process.env.RELATOS_EMAIL_WEBHOOK_URL = 'https://hook.exemplo/relatos'
    delete process.env.EMAIL_WEBHOOK_URL
    delete process.env.RESEND_API_KEY
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const resultado = await enviarRelatoPorEmail(relatoBase)
    expect(resultado.status).toBe('enviado')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://hook.exemplo/relatos')
    const corpo = JSON.parse(String(init.body)) as Record<string, unknown>
    expect(corpo.para).toBe('destino@exemplo.com')
    expect(corpo.tipo).toBe('relato')
    expect(String(corpo.assunto)).toContain('[LaudoRápido · Erro]')
    expect(String(corpo.corpo)).toContain('Protocolo')
    expect(String(corpo.texto)).toContain('Protocolo: proto-123')
    expect(String(corpo.texto)).toContain('AGENT_FEEDBACK_V1')
    expect(String(corpo.corpoAgente)).toContain('"schema": "laudo-rapido.feedback.v1"')
    expect((corpo.agente as Record<string, unknown>).category).toBe('bug')
  })

  it('devolve falhou quando o webhook responde erro', async () => {
    process.env.RELATOS_EMAIL_WEBHOOK_URL = 'https://hook.exemplo/relatos'
    delete process.env.EMAIL_WEBHOOK_URL
    vi.stubGlobal('fetch', vi.fn(async () => new Response('erro', { status: 503 })))

    const resultado = await enviarRelatoPorEmail(relatoBase)
    expect(resultado.status).toBe('falhou')
    expect(resultado.erro).toContain('503')
  })

  it('cai para o Resend quando não há webhook', async () => {
    delete process.env.RELATOS_EMAIL_WEBHOOK_URL
    delete process.env.EMAIL_WEBHOOK_URL
    process.env.RESEND_API_KEY = 'chave-teste'
    process.env.RELATOS_EMAIL = 'destino@exemplo.com'
    const fetchMock = vi.fn(async () => new Response('{"id":"1"}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const resultado = await enviarRelatoPorEmail(relatoBase)
    expect(resultado.status).toBe('enviado')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.resend.com/emails')
    const corpo = JSON.parse(String(init.body)) as { to: string[] }
    expect(corpo.to).toEqual(['destino@exemplo.com'])
  })

  it('marca nao-configurado sem provedor', async () => {
    delete process.env.RELATOS_EMAIL_WEBHOOK_URL
    delete process.env.EMAIL_WEBHOOK_URL
    delete process.env.RESEND_API_KEY
    const resultado = await enviarRelatoPorEmail(relatoBase)
    expect(resultado.status).toBe('nao-configurado')
  })
})

describe('store de relatos', () => {
  it('cria, lista, atualiza status e status do e-mail em disco', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'laudo-relatos-'))
    try {
      process.env.ADMIN_STORE_DIR = dir
      vi.resetModules()
      const store = await import('../src/lib/relatos/store')

      const criado = await store.criarRelato({
        categoria: 'melhoria',
        titulo: 'Melhorar relatório',
        descricao: 'Seria bom incluir um resumo no topo do laudo.',
        pagina: '/laudos/novo',
        contato: 'autor@exemplo.com',
        autorEmail: 'autor@exemplo.com',
        empresaId: null,
        userAgent: 'Teste/1.0',
      })
      expect(criado.id).toBeTruthy()
      expect(criado.status).toBe('novo')
      expect(criado.emailStatus).toBe('pendente')

      const lista = await store.listarRelatos()
      expect(lista).toHaveLength(1)
      expect(lista[0].titulo).toBe('Melhorar relatório')

      await store.atualizarEmailRelato(criado.id, 'falhou', 'Webhook respondeu 503.')
      const atualizadoEmail = (await store.listarRelatos())[0]
      expect(atualizadoEmail.emailStatus).toBe('falhou')
      expect(atualizadoEmail.emailErro).toContain('503')

      const resolvido = await store.atualizarStatusRelato(criado.id, 'resolvido')
      expect(resolvido?.status).toBe('resolvido')
      expect(await store.atualizarStatusRelato('nao-existe', 'arquivado')).toBeNull()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

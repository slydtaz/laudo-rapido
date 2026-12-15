import { createHmac } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '..')
const TSX_CLI = path.join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs')
const SERVER = path.join(ROOT, 'mcp', 'laudo-admin', 'server.ts')

const SEGREDO_TESTE = 's'.repeat(64)
const IP_EVENTO = '203.0.113.10'
const HASH_EVENTO = createHmac('sha256', SEGREDO_TESTE)
  .update(`admin-ip:${IP_EVENTO}`)
  .digest('hex')

const FERRAMENTAS = [
  'laudo_resumo',
  'laudo_eventos',
  'laudo_atividade_suspeita',
  'laudo_bloqueios',
  'laudo_bloquear_ip',
  'laudo_desbloquear_ip',
  'laudo_relatos',
  'laudo_atualizar_relato',
  'laudo_usuarios',
  'laudo_saude',
]

let dir = ''
let client: Client

async function chamar(nome: string, args: Record<string, unknown> = {}) {
  const resultado = await client.callTool({ name: nome, arguments: args })
  const blocos = (resultado.content ?? []) as Array<{ type: string; text?: string }>
  const texto = blocos.find((bloco) => bloco.type === 'text')?.text ?? ''
  let dados: any = null
  try {
    dados = texto ? JSON.parse(texto) : null
  } catch {
    dados = null
  }
  return { resultado, dados, texto }
}

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'laudo-mcp-'))
  const agora = new Date().toISOString()
  await writeFile(
    path.join(dir, 'eventos.json'),
    JSON.stringify([
      {
        id: 'evt-1',
        tipo: 'login-falha',
        categoria: 'ataque-login',
        severidade: 'alto',
        ipHash: HASH_EVENTO,
        ipMascara: '203.0.113.x',
        detalhe: 'senha incorreta',
        criadoEm: agora,
      },
      {
        id: 'evt-2',
        tipo: 'secret-sonda',
        categoria: 'secrets',
        severidade: 'alto',
        ipHash: 'b'.repeat(64),
        ipMascara: '198.51.100.x',
        detalhe: 'sondagem de /.env',
        criadoEm: agora,
      },
    ]),
  )
  await writeFile(
    path.join(dir, 'relatos.json'),
    JSON.stringify([
      {
        id: 'relato-1',
        categoria: 'erro',
        status: 'novo',
        titulo: 'Erro ao salvar laudo',
        descricao: 'Ao clicar em salvar aparece uma mensagem genérica.',
        pagina: '/laudos/novo',
        contato: 'autor@exemplo.com',
        autorEmail: 'autor@exemplo.com',
        empresaId: null,
        userAgent: 'Teste/1.0',
        criadoEm: agora,
        emailStatus: 'enviado',
        emailErro: null,
      },
    ]),
  )

  const env: Record<string, string> = {}
  for (const [chave, valor] of Object.entries(process.env)) {
    if (typeof valor === 'string') env[chave] = valor
  }
  env.LAUDO_MCP_ROOT = ROOT
  env.ADMIN_STORE_DIR = dir
  env.ADMIN_SESSION_SECRET = SEGREDO_TESTE
  env.ADMIN_BASE_URL = 'http://localhost:3100'

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [TSX_CLI, SERVER],
    cwd: ROOT,
    env,
  })
  client = new Client({ name: 'teste-mcp-laudo-rapido', version: '1.0.0' })
  await client.connect(transport)
})

afterAll(async () => {
  try {
    await client?.close()
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true })
  }
})

describe('MCP laudo-rapido-admin (stdio)', () => {
  it('lista as ferramentas administrativas esperadas', async () => {
    const { tools } = await client.listTools()
    const nomes = tools.map((tool) => tool.name)
    for (const nome of FERRAMENTAS) {
      expect(nomes, nome).toContain(nome)
    }
  })

  it('consulta eventos com filtro e relatos do store', async () => {
    const eventos = await chamar('laudo_eventos', { limite: 10 })
    expect(eventos.dados.total).toBe(2)
    expect(eventos.dados.eventos[0].ipMascara).toBeTruthy()
    expect(eventos.dados.eventos[0].ipHashPrefixo).toHaveLength(12)

    const filtrados = await chamar('laudo_eventos', { categoria: 'ataque-login' })
    expect(filtrados.dados.total).toBe(1)
    expect(filtrados.dados.eventos[0].tipo).toBe('login-falha')

    const relatos = await chamar('laudo_relatos', {})
    expect(relatos.dados.total).toBe(1)
    expect(relatos.dados.relatos[0].id).toBe('relato-1')
  })

  it('agrega atividade suspeita por IP e reflete bloqueio', async () => {
    const antes = await chamar('laudo_atividade_suspeita', { horas: 24, limite: 5 })
    expect(antes.dados.eventosAnalisados).toBe(2)
    expect(antes.dados.suspeitos.length).toBeGreaterThanOrEqual(1)
    expect(antes.dados.suspeitos[0].risco).toBeGreaterThan(0)

    const bloqueio = await chamar('laudo_bloquear_ip', {
      ip: '203.0.113.10',
      motivo: 'Teste automatizado do MCP',
      horas: 0,
    })
    expect(bloqueio.dados.ok).toBe(true)
    expect(bloqueio.dados.permanente).toBe(true)
    expect(bloqueio.dados.ipMascara).toBe('203.0.113.x')

    const salvo = JSON.parse(await readFile(path.join(dir, 'bloqueios.json'), 'utf8')) as Array<{
      expiraEm: string | null
      criadoPor: string
    }>
    expect(salvo).toHaveLength(1)
    expect(salvo[0].expiraEm).toBeNull()
    expect(salvo[0].criadoPor).toBe('mcp:laudo-admin')

    const bloqueios = await chamar('laudo_bloqueios')
    expect(bloqueios.dados.total).toBe(1)
    expect(bloqueios.dados.permanentes).toBe(1)

    const depois = await chamar('laudo_atividade_suspeita', { horas: 24, limite: 5 })
    const suspeito = (depois.dados.suspeitos as Array<{ ipMascara: string; bloqueado: boolean }>).find(
      (item) => item.ipMascara === '203.0.113.x',
    )
    expect(suspeito?.bloqueado).toBe(true)

    const desbloqueio = await chamar('laudo_desbloquear_ip', { ip: '203.0.113.10' })
    expect(desbloqueio.dados.ok).toBe(true)
    expect(desbloqueio.dados.existia).toBe(true)
    const vazios = await chamar('laudo_bloqueios')
    expect(vazios.dados.total).toBe(0)
  })

  it('valida IP inválido e atualiza status de relato', async () => {
    const invalido = await chamar('laudo_bloquear_ip', {
      ip: 'nao-e-ip',
      motivo: 'teste',
    })
    expect(invalido.resultado.isError).toBe(true)
    expect(invalido.texto).toContain('IP inválido')

    const atualizado = await chamar('laudo_atualizar_relato', {
      id: 'relato-1',
      status: 'resolvido',
    })
    expect(atualizado.dados.status).toBe('resolvido')

    const resolvidos = await chamar('laudo_relatos', { status: 'resolvido' })
    expect(resolvidos.dados.total).toBe(1)
  })
})

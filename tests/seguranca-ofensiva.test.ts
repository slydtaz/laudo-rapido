import { eq } from 'drizzle-orm'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import nextConfig from '../next.config'
import { GET as cronMigracoes } from '../src/app/api/cron/migracoes/route'
import { POST as login } from '../src/app/api/v1/auth/login/route'
import { POST as verificar } from '../src/app/api/v1/auth/verificar/route'
import { GET as getExportar } from '../src/app/api/v1/conta/exportar/route'
import { GET as getVisita, PATCH as patchVisita } from '../src/app/api/v1/visitas/[id]/route'
import { POST as postFotos } from '../src/app/api/v1/visitas/[id]/fotos/route'
import { GET as getVisitas } from '../src/app/api/v1/visitas/route'
import { middleware } from '../src/middleware'
import { acessoOuErro, ERRO_ACESSO } from '../src/lib/auth/acesso'
import { destinoSeguro } from '../src/lib/auth/destino'
import { hashSenha } from '../src/lib/auth/password'
import { criarSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import {
  empresas,
  membrosOrganizacao,
  sessoes,
  usuarios,
  visitas,
} from '../src/lib/db/schema'

const ORIGINAIS = {
  EMAIL_PERMITIDO: process.env.EMAIL_PERMITIDO,
  SESSION_SECRET: process.env.SESSION_SECRET,
  ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
  CRON_SECRET: process.env.CRON_SECRET,
  ADMIN_STORE_DIR: process.env.ADMIN_STORE_DIR,
}

const SENHA = 'senha-ofensiva-123'
const EMAIL_A = 'ofensiva-a@exemplo.local'
const EMAIL_B = 'ofensiva-b@exemplo.local'

let empresaA = ''
let empresaB = ''
let usuarioA = ''
let usuarioB = ''
let tokenA = ''
let tokenB = ''
let visitaA = ''

function req(
  caminho: string,
  opcoes: {
    metodo?: string
    token?: string | null
    corpo?: unknown
    headers?: Record<string, string>
  } = {},
) {
  const { metodo = 'GET', token = null, corpo, headers = {} } = opcoes
  return new Request(`http://localhost${caminho}`, {
    method: metodo,
    headers: {
      ...(token ? { cookie: `sessao=${token}` } : {}),
      ...(corpo === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  })
}

function nreq(caminho: string, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost${caminho}`, { headers })
}

beforeEach(async () => {
  process.env.EMAIL_PERMITIDO = EMAIL_A
  process.env.SESSION_SECRET = 'segredo-de-teste-com-tamanho-suficiente-32'
  process.env.ADMIN_SESSION_SECRET = 'a'.repeat(64)
  process.env.CRON_SECRET = 'cron-segredo-de-teste'
  delete process.env.ADMIN_STORE_DIR
  setBancoAtivo(await criarBancoTeste())

  const [a] = await db.insert(empresas).values({ nome: 'Org Ofensiva A' }).returning()
  const [b] = await db.insert(empresas).values({ nome: 'Org Ofensiva B' }).returning()
  empresaA = a.id
  empresaB = b.id

  const senhaHash = await hashSenha(SENHA)
  const [ua] = await db
    .insert(usuarios)
    .values({
      empresaId: empresaA,
      email: EMAIL_A,
      nome: 'Usuária A',
      senhaHash,
      emailVerificadoEm: new Date(),
      papel: 'proprietario',
    })
    .returning()
  const [ub] = await db
    .insert(usuarios)
    .values({
      empresaId: empresaB,
      email: EMAIL_B,
      nome: 'Usuário B',
      senhaHash,
      emailVerificadoEm: new Date(),
      papel: 'proprietario',
    })
    .returning()
  usuarioA = ua.id
  usuarioB = ub.id

  await db.insert(membrosOrganizacao).values([
    { empresaId: empresaA, usuarioId: usuarioA, papel: 'proprietario', statusMembro: 'ativo' },
    { empresaId: empresaB, usuarioId: usuarioB, papel: 'proprietario', statusMembro: 'ativo' },
  ])

  tokenA = await criarSessao(usuarioA, empresaA)
  tokenB = await criarSessao(usuarioB, empresaB)

  const [v] = await db
    .insert(visitas)
    .values({
      empresaId: empresaA,
      clientId: '11111111-1111-4111-8111-111111111111',
      dados: { cliente: 'Cliente Sigiloso A', tipo: 'HVAC', observacoes: 'Privado' },
      token: 'token-opaco-a',
      criadoPor: usuarioA,
      capturadoEm: new Date('2026-12-15T10:00:00Z'),
    })
    .returning()
  visitaA = v.id
})

afterEach(() => {
  setBancoAtivo(undefined)
  for (const [chave, valor] of Object.entries(ORIGINAIS)) {
    if (valor === undefined) delete process.env[chave]
    else process.env[chave] = valor
  }
})

describe('pentest local - controle de acesso e sessão', () => {
  it('bloqueia páginas e APIs protegidas sem sessão', () => {
    for (const pagina of ['/visitas', '/planos', '/conta', '/configuracoes', '/feedback']) {
      const resposta = middleware(nreq(pagina))
      expect(resposta.status, pagina).toBe(307)
      expect(resposta.headers.get('location'), pagina).toBe('http://localhost/login')
    }
    expect(middleware(nreq('/api/v1/visitas')).status).toBe(401)
    expect(middleware(nreq('/api/v1/conta')).status).toBe(401)
    expect(middleware(nreq('/api/v1/admin/eventos')).status).toBe(401)
    // Cabeçalho usado em CVE antiga de bypass de middleware não pula o gate.
    expect(middleware(nreq('/visitas', { 'x-middleware-subrequest': 'middleware' })).status).toBe(307)
    expect(middleware(nreq('/api/v1/visitas', { 'x-middleware-subrequest': 'middleware' })).status).toBe(401)
  })

  it('mantém rotas públicas corretas e não expõe o admin', () => {
    for (const rota of ['/registro', '/login', '/documentos', '/apresentacao', '/convite/codigo', '/m/token-exemplo', '/o/token-exemplo']) {
      expect(middleware(nreq(rota)).status, rota).toBe(200)
    }
    expect(middleware(nreq('/admin')).status).toBe(200)
    expect(middleware(nreq('/admin/qualquer')).status).toBe(200)
    expect(middleware(nreq('/api/v1/admin/eventos')).status).toBe(401)
  })

  it('rejeita cookie de sessão forjado, apagado e membro suspenso', async () => {
    const forjado = await getVisitas(req('/api/v1/visitas', { token: 'a'.repeat(43) }))
    expect(forjado.status).toBe(401)

    await db.delete(sessoes)
    const apagada = await getVisitas(req('/api/v1/visitas', { token: tokenA }))
    expect(apagada.status).toBe(401)

    tokenA = await criarSessao(usuarioA, empresaA)
    await db
      .update(membrosOrganizacao)
      .set({ statusMembro: 'suspenso' })
      .where(eq(membrosOrganizacao.usuarioId, usuarioA))
    const suspenso = await acessoOuErro(req('/api/v1/visitas', { token: tokenA }))
    expect('resposta' in suspenso).toBe(true)
    if ('resposta' in suspenso) {
      expect(suspenso.resposta.status).toBe(403)
      await expect(suspenso.resposta.json()).resolves.toEqual(ERRO_ACESSO)
    }
  })

  it('impede leitura, edição e listagem de laudo de outra organização (IDOR/BOLA)', async () => {
    const leitura = await getVisita(req(`/api/v1/visitas/${visitaA}`, { token: tokenB }), {
      params: Promise.resolve({ id: visitaA }),
    })
    expect(leitura.status).toBe(404)

    const edicao = await patchVisita(
      req(`/api/v1/visitas/${visitaA}`, {
        metodo: 'PATCH',
        token: tokenB,
        corpo: { dados: { cliente: 'Invadido', tipo: 'HVAC', observacoes: 'x' } },
        headers: { origin: 'http://localhost' },
      }),
      { params: Promise.resolve({ id: visitaA }) },
    )
    expect(edicao.status).toBe(404)

    const listaB = await getVisitas(req('/api/v1/visitas', { token: tokenB }))
    expect(listaB.status).toBe(200)
    expect(await listaB.text()).not.toContain('Cliente Sigiloso A')

    const listaA = await getVisitas(req('/api/v1/visitas', { token: tokenA }))
    expect(listaA.status).toBe(200)
    expect(await listaA.text()).toContain('Cliente Sigiloso A')
  })

  it('bloqueia mutações cross-site, Origin null e aceita mesma origem', async () => {
    const base = {
      metodo: 'PATCH',
      token: tokenA,
      corpo: { dados: { cliente: 'Alterado', tipo: 'HVAC', observacoes: 'ok' } },
    }
    const params = { params: Promise.resolve({ id: visitaA }) }

    const externo = await patchVisita(
      req(`/api/v1/visitas/${visitaA}`, { ...base, headers: { origin: 'https://malicioso.example' } }),
      params,
    )
    expect(externo.status).toBe(403)

    const fetchMetadata = await patchVisita(
      req(`/api/v1/visitas/${visitaA}`, { ...base, headers: { 'sec-fetch-site': 'cross-site' } }),
      params,
    )
    expect(fetchMetadata.status).toBe(403)

    const origemNula = await patchVisita(
      req(`/api/v1/visitas/${visitaA}`, { ...base, headers: { origin: 'null' } }),
      params,
    )
    expect(origemNula.status).toBe(403)

    const mesmaOrigem = await patchVisita(
      req(`/api/v1/visitas/${visitaA}`, { ...base, headers: { origin: 'http://localhost' } }),
      params,
    )
    expect(mesmaOrigem.status).toBe(200)
  })
})

describe('pentest local - autenticação, injeção e upload', () => {
  it('rejeita campos forjados, e-mail inválido e injeção SQL no login', async () => {
    const forjado = await login(
      req('/api/v1/auth/login', {
        metodo: 'POST',
        corpo: { email: EMAIL_A, senha: SENHA, papel: 'admin', empresaId: empresaB },
      }),
    )
    expect(forjado.status).toBe(400)
    expect(forjado.headers.get('set-cookie')).toBeNull()

    const sqli = await login(
      req('/api/v1/auth/login', {
        metodo: 'POST',
        corpo: { email: "' OR 1=1 --", senha: SENHA },
      }),
    )
    expect(sqli.status).toBe(400)
    expect(sqli.headers.get('set-cookie')).toBeNull()

    const errada = await login(
      req('/api/v1/auth/login', {
        metodo: 'POST',
        corpo: { email: EMAIL_A, senha: 'senha-errada' },
      }),
    )
    expect(errada.status).toBe(401)
    expect(errada.headers.get('set-cookie')).toBeNull()

    const correta = await login(
      req('/api/v1/auth/login', {
        metodo: 'POST',
        corpo: { email: ` ${EMAIL_A.toUpperCase()} `, senha: SENHA },
      }),
    )
    expect(correta.status).toBe(200)
    const cookie = correta.headers.get('set-cookie') ?? ''
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Path=/')
  })

  it('limita força bruta no código de verificação e responde 429', async () => {
    const status: number[] = []
    for (let i = 0; i < 10; i++) {
      const resposta = await verificar(
        req('/api/v1/auth/verificar', {
          metodo: 'POST',
          corpo: { email: 'alvo@exemplo.local', codigo: '000000' },
          headers: { 'x-forwarded-for': '198.51.100.77' },
        }),
      )
      status.push(resposta.status)
    }
    expect(status.at(-1)).toBe(429)
    expect(status.slice(0, 9).every((codigo) => codigo === 400)).toBe(true)
  })

  it('rejeita upload com HTML, SVG e corpo inválido antes de gravar mídia', async () => {
    const params = { params: Promise.resolve({ id: visitaA }) }
    const html = await postFotos(
      req(`/api/v1/visitas/${visitaA}/fotos`, {
        metodo: 'POST',
        token: tokenA,
        corpo: { dataUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==' },
        headers: { origin: 'http://localhost' },
      }),
      params,
    )
    expect(html.status).toBe(400)

    const svg = await postFotos(
      req(`/api/v1/visitas/${visitaA}/fotos`, {
        metodo: 'POST',
        token: tokenA,
        corpo: { dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' },
        headers: { origin: 'http://localhost' },
      }),
      params,
    )
    expect(svg.status).toBe(400)

    const invalido = await postFotos(
      req(`/api/v1/visitas/${visitaA}/fotos`, {
        metodo: 'POST',
        token: tokenA,
        corpo: { dataUrl: 'nao-e-data-url' },
        headers: { origin: 'http://localhost' },
      }),
      params,
    )
    expect(invalido.status).toBe(400)

    const outroTenant = await postFotos(
      req(`/api/v1/visitas/${visitaA}/fotos`, {
        metodo: 'POST',
        token: tokenB,
        corpo: { dataUrl: 'data:image/png;base64,AAAA' },
        headers: { origin: 'http://localhost' },
      }),
      params,
    )
    expect(outroTenant.status).toBe(404)
  })

  it('bloqueia open redirect em todos os formatos conhecidos', () => {
    for (const valor of [
      'https://malicioso.example',
      '//malicioso.example',
      '/\\malicioso.example',
      '/%5cmalicioso.example',
      'javascript:alert(1)',
      '///malicioso.example',
    ]) {
      expect(destinoSeguro(valor), valor).toBe('/')
    }
    expect(destinoSeguro('/visitas?filtro=1#topo')).toBe('/visitas?filtro=1#topo')
    expect(destinoSeguro(null)).toBe('/')
  })

  it('não expõe hash de senha na exportação e exige sessão', async () => {
    const semSessao = await getExportar(req('/api/v1/conta/exportar'))
    expect(semSessao.status).toBe(401)
    const resposta = await getExportar(req('/api/v1/conta/exportar', { token: tokenA }))
    expect(resposta.status).toBe(200)
    const texto = await resposta.text()
    expect(texto).not.toContain('senhaHash')
    expect(texto).not.toContain('senha_hash')
    expect(texto).not.toContain('password')
  })
})

describe('pentest local - sondagem, cabeçalhos e rotas novas', () => {
  it('registra sondas de secrets/DB com rewrite neutro', () => {
    for (const rota of ['/.env', '/.git/config', '/phpmyadmin', '/api/v1/secrets']) {
      const resposta = middleware(nreq(rota))
      expect(resposta.status, rota).toBe(200)
      const destino = resposta.headers.get('x-middleware-rewrite') ?? ''
      expect(destino, rota).toContain('/api/v1/seguranca/sonda')
      expect(destino, rota).toContain('rota=')
    }
  })

  it('mantém CSP e cabeçalhos de segurança nas respostas', async () => {
    expect(nextConfig.poweredByHeader).toBe(false)
    const regras = await nextConfig.headers!()
    const global = regras.find((regra) => regra.source === '/(.*)')
    expect(global).toBeTruthy()
    const mapa = new Map(global!.headers.map((h) => [h.key, h.value]))
    const respostaCsp = middleware(nreq('/login'))
    const csp = respostaCsp.headers.get('Content-Security-Policy') ?? ''
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/)
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/)
    expect(mapa.get('X-Content-Type-Options')).toBe('nosniff')
    expect(mapa.get('X-Frame-Options')).toBe('DENY')
    expect(mapa.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(mapa.get('Strict-Transport-Security')).toContain('max-age=63072000')

    const admin = regras.find((regra) => regra.source === '/admin/:path*')
    const adminMap = new Map(admin!.headers.map((h) => [h.key, h.value]))
    expect(adminMap.get('X-Robots-Tag')).toContain('noindex')
    expect(adminMap.get('Cache-Control')).toContain('no-store')
  })

  it('protege a rota de migrações com CRON_SECRET e falha fechado', async () => {
    const semAuth = await cronMigracoes(req('/api/cron/migracoes', { metodo: 'POST' }))
    expect(semAuth.status).toBe(401)
    const errado = await cronMigracoes(
      req('/api/cron/migracoes', {
        metodo: 'POST',
        headers: { authorization: 'Bearer segredo-errado' },
      }),
    )
    expect(errado.status).toBe(401)
    delete process.env.CRON_SECRET
    const semSegredo = await cronMigracoes(
      req('/api/cron/migracoes', { metodo: 'POST', headers: { authorization: 'Bearer ' } }),
    )
    expect(semSegredo.status).toBe(401)
  })

  it('em manutenção bloqueia páginas/APIs e preserva saúde, cron e admin', () => {
    process.env.MANUTENCAO_ATIVA = '1'
    try {
      const home = middleware(nreq('/'))
      expect(home.status).toBe(307)
      expect(home.headers.get('location') ?? '').toBe('http://localhost/manutencao')
      const api = middleware(nreq('/api/v1/visitas'))
      expect(api.status).toBe(503)
      expect(api.headers.get('content-type') ?? '').toContain('application/json')
      expect(middleware(nreq('/api/health')).status).toBe(200)
      expect(middleware(nreq('/api/cron/emails')).status).not.toBe(503)
      expect(middleware(nreq('/admin/login')).status).toBe(200)
    } finally {
      delete process.env.MANUTENCAO_ATIVA
    }
  })

  it('sem cookie de admin não há acesso a dados administrativos', () => {
    const semCookie = middleware(nreq('/api/v1/admin/eventos'))
    expect(semCookie.status).toBe(401)
    const comCookie = middleware(
      nreq('/api/v1/admin/eventos', { cookie: 'sessao_admin=opaco' }),
    )
    expect(comCookie.status).toBe(200)
  })
})

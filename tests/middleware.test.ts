import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it } from 'vitest'

import { config, middleware, ROTAS_PUBLICAS } from '../src/middleware'

function req(caminho: string) {
  return new NextRequest(`http://localhost${caminho}`)
}

/** Rotas que precisam responder sem cookie, inclusive para e-mail não liberado. */
const MANUTENCAO_ORIGINAL = process.env.MANUTENCAO_ATIVA

afterEach(() => {
  if (MANUTENCAO_ORIGINAL === undefined) delete process.env.MANUTENCAO_ATIVA
  else process.env.MANUTENCAO_ATIVA = MANUTENCAO_ORIGINAL
})

const LIBERADAS = [
  '/login',
  '/registro',
  '/apresentacao',
  '/em-desenvolvimento',
  '/manutencao',
  '/offline',
  '/esqueci-senha',
  '/redefinir-senha',
  '/verificar-email',
  '/convite',
  '/m',
  '/o',
  '/api/health',
  '/api/cron',
  '/api/webhooks/asaas',
  '/api/v1/convites',
  '/api/v1/auth/demo-links',
  '/api/v1/auth/login',
  '/api/v1/auth/registro',
  '/api/v1/auth/verificar',
  '/api/v1/auth/verificar/reenviar',
  '/api/v1/auth/senha/esqueci',
  '/api/v1/auth/senha/redefinir',
  '/api/v1/auth/google',
  '/api/v1/auth/google/callback',
  '/api/v1/auth/github',
  '/api/v1/auth/github/callback',
  '/api/v1/auth/logout',
  '/api/v1/seguranca',
  '/documentos',
  '/privacidade',
  '/termos',
  '/cookies',
]

function bateNoMatcher(caminho: string) {
  return config.matcher.some((padrao) => new RegExp(`^${padrao}$`).test(caminho))
}

describe('middleware do gate de produção', () => {
  it('expõe exatamente as rotas públicas permitidas', () => {
    expect(ROTAS_PUBLICAS).toEqual(LIBERADAS)
    expect(ROTAS_PUBLICAS).toContain('/apresentacao')
  })

  it('mantém login, Google, recuperação, health e telas de bloqueio acessíveis sem sessão', () => {
    for (const caminho of LIBERADAS) {
      const resposta = middleware(req(caminho))
      expect(resposta.status, caminho).toBe(200)
      expect(resposta.headers.get('x-middleware-next'), caminho).toBe('1')
    }
  })

  it('libera a entrega pública do laudo por token sem sessão', () => {
    const resposta = middleware(req('/o/token-opaco-de-entrega'))
    expect(resposta.status).toBe(200)
    expect(resposta.headers.get('x-middleware-next')).toBe('1')
    expect(resposta.headers.get('location')).toBeNull()
  })

  it('serve a vitrine pública na raiz sem sessão, sem redirecionar', () => {
    const resposta = middleware(req('/'))

    expect(resposta.status).toBe(200)
    const rewrite = resposta.headers.get('x-middleware-rewrite') ?? ''
    expect(rewrite).toContain('/apresentacao')
    expect(resposta.headers.get('location')).toBeNull()
  })

  it('mantém a home do app na raiz para quem já tem sessão', () => {
    const comCookie = new NextRequest('http://localhost/', {
      headers: { cookie: 'sessao=opaco' },
    })
    const resposta = middleware(comCookie)

    expect(resposta.status).toBe(200)
    expect(resposta.headers.get('x-middleware-next')).toBe('1')
    expect(resposta.headers.get('x-middleware-rewrite')).toBeNull()
  })

  it('redireciona páginas protegidas sem cookie para /login', () => {
    for (const caminho of [
      '/planos',
      '/visitas',
      '/visitas/nova',
      '/configuracoes',
      '/conta',
    ]) {
      const resposta = middleware(req(caminho))
      expect(resposta.status, caminho).toBe(307)
      expect(resposta.headers.get('location'), caminho).toBe('http://localhost/login')
    }
  })

  it('devolve 401 JSON para API protegida sem cookie', async () => {
    for (const caminho of ['/api/v1/visitas', '/api/v1/conta', '/api/v1/sessao']) {
      const resposta = middleware(req(caminho))
      expect(resposta.status, caminho).toBe(401)
      expect(await resposta.json(), caminho).toEqual({
        erro: 'Sessão inválida ou expirada.',
      })
    }
  })

  it('deixa passar com cookie: a validação real fica no servidor', () => {
    const comCookie = new NextRequest('http://localhost/visitas', {
      headers: { cookie: 'sessao=opaco' },
    })
    expect(middleware(comCookie).status).toBe(200)
  })

  it('deixa o admin decidir o 404 e protege as APIs do admin', () => {
    // A página /admin chama exigirAdmin() e devolve 404; o Edge não redireciona
    // para não revelar a entrada do painel.
    expect(middleware(req('/admin')).status).toBe(200)
    expect(
      middleware(
        new NextRequest('http://localhost/admin', {
          headers: { cookie: 'sessao=opaco' },
        }),
      ).status,
    ).toBe(200)
    expect(
      middleware(
        new NextRequest('http://localhost/admin', {
          headers: { cookie: 'sessao_admin=opaco' },
        }),
      ).status,
    ).toBe(200)

    expect(middleware(req('/admin/login')).status).toBe(200)
    expect(middleware(req('/api/v1/admin/auth/google')).status).toBe(200)

    const apiSemCookie = middleware(req('/api/v1/admin/eventos'))
    expect(apiSemCookie.status).toBe(401)
    expect(apiSemCookie.headers.get('content-type')).toContain('application/json')
  })

  it('registra sondagem de secrets/DB via rewrite em vez de redirecionar', () => {
    for (const caminho of ['/.env', '/.git/config', '/phpmyadmin', '/api/v1/secrets']) {
      const resposta = middleware(req(caminho))
      expect(resposta.status, caminho).toBe(200)
      const rewrite = resposta.headers.get('x-middleware-rewrite') ?? ''
      expect(rewrite, caminho).toContain('/api/v1/seguranca/sonda')
      expect(rewrite, caminho).toContain('rota=')
    }
  })

  it('serve os documentos legais sem sessão, inclusive com ?doc=', () => {
    for (const caminho of [
      '/documentos',
      '/documentos?doc=privacidade',
      '/documentos?doc=termos',
      '/documentos?doc=cookies',
    ]) {
      const resposta = middleware(req(caminho))
      expect(resposta.status, caminho).toBe(200)
      expect(resposta.headers.get('x-middleware-next'), caminho).toBe('1')
      expect(resposta.headers.get('location'), caminho).toBeNull()
    }
  })

  it('limpa cookies do admin em navegação real, inclusive no rewrite da raiz', () => {
    const navegacao = new NextRequest('http://localhost/', {
      headers: {
        cookie: 'sessao_admin=opaco; admin_pendente=1; admin_oauth_google=2; admin_oauth_github=3',
        'sec-fetch-mode': 'navigate',
      },
    })
    const resposta = middleware(navegacao)
    expect(resposta.status).toBe(200)
    expect(resposta.headers.get('x-middleware-rewrite') ?? '').toContain('/apresentacao')
    const setCookie = resposta.headers.get('set-cookie') ?? ''
    for (const nome of ['sessao_admin', 'admin_pendente', 'admin_oauth_google', 'admin_oauth_github']) {
      expect(setCookie, nome).toContain(`${nome}=`)
    }

    const rsc = new NextRequest('http://localhost/login', {
      headers: { cookie: 'sessao_admin=opaco', rsc: '1' },
    })
    expect(middleware(rsc).headers.get('set-cookie') ?? '').toContain('sessao_admin=')
  })

  it('não limpa cookies do admin em prefetch, fetch em segundo plano nem no health', () => {
    const casos = [
      new NextRequest('http://localhost/login', {
        headers: { cookie: 'sessao_admin=opaco', 'next-router-prefetch': '1' },
      }),
      new NextRequest('http://localhost/login', {
        headers: { cookie: 'sessao_admin=opaco', 'sec-purpose': 'prefetch' },
      }),
      new NextRequest('http://localhost/api/health', {
        headers: { cookie: 'sessao_admin=opaco', 'sec-fetch-mode': 'cors' },
      }),
      new NextRequest('http://localhost/login', {
        headers: { cookie: 'sessao_admin=opaco', 'sec-fetch-mode': 'cors' },
      }),
    ]
    for (const requisicao of casos) {
      const resposta = middleware(requisicao)
      expect(resposta.headers.get('set-cookie')).toBeNull()
    }
  })

  it('em manutenção global mostra a tela em páginas e 503 em APIs, sem bloquear saúde/cron/admin', () => {
    process.env.MANUTENCAO_ATIVA = '1'

    for (const caminho of ['/', '/login', '/registro', '/visitas/nova', '/o/token']) {
      const resposta = middleware(req(caminho))
      expect(resposta.status, caminho).toBe(307)
      expect(resposta.headers.get('location') ?? '', caminho).toBe('http://localhost/manutencao')
      expect(resposta.headers.get('retry-after'), caminho).toBe('300')
    }

    const api = middleware(req('/api/v1/visitas'))
    expect(api.status).toBe(503)
    expect(api.headers.get('content-type')).toContain('application/json')
    expect(api.headers.get('x-middleware-rewrite')).toBeNull()

    for (const caminho of ['/manutencao', '/api/health', '/api/cron/emails', '/admin/login']) {
      const resposta = middleware(req(caminho))
      expect(resposta.status, caminho).not.toBe(503)
      expect(resposta.headers.get('x-middleware-rewrite'), caminho).toBeNull()
    }
    expect(middleware(req('/manutencao')).status).toBe(200)
    expect(middleware(req('/api/health')).status).toBe(200)
    expect(middleware(req('/admin/login')).status).toBe(200)

    const adminApiSemCookie = middleware(req('/api/v1/admin/eventos'))
    expect(adminApiSemCookie.status).toBe(401)
    const adminApiComCookie = middleware(
      new NextRequest('http://localhost/api/v1/admin/eventos', {
        headers: { cookie: 'sessao_admin=opaco' },
      }),
    )
    expect(adminApiComCookie.status).toBe(200)
  })

  it('não intercepta assets do Next nem arquivos com extensão', () => {
    for (const caminho of [
      '/_next/static/chunks/app.js',
      '/_next/static/chunks',
      '/__next/static/chunks',
      '/logo.png',
      '/favicon.ico',
    ]) {
      expect(bateNoMatcher(caminho), caminho).toBe(false)
    }
    expect(bateNoMatcher('/visitas')).toBe(true)
  })
})

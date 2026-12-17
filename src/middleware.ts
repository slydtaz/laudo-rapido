import { NextResponse, type NextRequest } from 'next/server'

/**
 * Únicas rotas acessíveis sem sessão: login (senha e Google), recuperação,
 * verificação, a vitrine pública (/apresentacao), health, páginas legais
 * (/privacidade, /termos, /cookies) e as telas de bloqueio. `/registro`,
 * `/planos`, `/o/:token` e todo o resto ficam protegidos por padrão. A
 * allowlist não roda aqui: o Edge só decide se há cookie; a validação real
 * acontece nos layouts e nas rotas.
 */
export const ROTAS_PUBLICAS = [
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

/** Espelha ERRO_SESSAO sem importar módulos de banco para o runtime do Edge. */
const ERRO_SESSAO_API = { erro: 'Sessão inválida ou expirada.' }

const COOKIES_ADMIN = [
  'sessao_admin',
  'admin_pendente',
  'admin_oauth_google',
  'admin_oauth_github',
]

/** Ao sair do painel, o admin esquece os cookies; voltar exige login de novo. */
function limparCookiesAdmin(req: NextRequest, resposta: NextResponse): NextResponse {
  // Prefetch do Next (ex.: link "Voltar ao app" ou "Configurações") não é
  // navegação real: limpar aqui apagaria a sessão/pendência sem o usuário sair.
  const prefetch =
    req.headers.get('next-router-prefetch') === '1' ||
    req.headers.get('purpose') === 'prefetch' ||
    req.headers.get('sec-purpose') === 'prefetch'
  if (prefetch) return resposta

  // Só navegação real (documento ou RSC de clique) tira o admin. Polling
  // (/api/health) e demais fetches em segundo plano não podem apagar a sessão.
  const modo = req.headers.get('sec-fetch-mode')
  const rsc = req.headers.get('rsc') === '1'
  const navegacaoDocumento =
    modo === 'navigate' ||
    (modo === null && (req.headers.get('accept') || '').includes('text/html'))
  if (!navegacaoDocumento && !rsc) return resposta

  if (COOKIES_ADMIN.some((nome) => req.cookies.has(nome))) {
    for (const nome of COOKIES_ADMIN) resposta.cookies.delete(nome)
  }
  return resposta
}

/**
 * Checagem leve, segura no Edge runtime: apenas a presença do cookie `sessao`.
 * A validação real (lookup + expiração + allowlist) é feita por `exigirAcesso`.
 */
const PADRAO_SONDA =
  /(?:^|\/)(?:\.env(?:\.[^/]*)?|\.git|\.aws|\.ssh|secrets?|credentials|wp-admin|phpmyadmin|adminer|docker-compose\.ya?ml|backup|dump|db|sql|postgres|mysql|pgadmin|api\/v1\/(?:db|sql|secrets?|env|debug))(?:\/|$)/i

const MANUTENCAO_ISENTAS = ['/manutencao', '/api/health', '/api/cron', '/admin', '/api/v1/admin']

function manutencaoAtiva(): boolean {
  const valor = (process.env.MANUTENCAO_ATIVA ?? '').trim().toLowerCase()
  return valor === '1' || valor === 'true' || valor === 'sim' || valor === 'on'
}

function rotaIsentaDeManutencao(pathname: string): boolean {
  return MANUTENCAO_ISENTAS.some(
    (rota) => pathname === rota || pathname.startsWith(`${rota}/`),
  )
}

export function criarNonceCsp(): string {
  return btoa(crypto.randomUUID())
}

/** CSP com nonce por requisição; remove `unsafe-inline` de script-src. */
export function montarCsp(nonce: string): string {
  const desenvolvimento = process.env.NODE_ENV === 'development'
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desenvolvimento ? " 'unsafe-eval'" : ''}`,
    // Em desenvolvimento o Next DevTools injeta <style> em runtime (sem nonce
    // possível); em produção o style-src continua 'self'. Estilos inline via
    // atributo `style` (React) são cobertos por style-src-attr.
    desenvolvimento ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' https://*.r2.cloudflarestorage.com${desenvolvimento ? ' ws:' : ''}`,
    "frame-src 'self' data: blob:",
    "upgrade-insecure-requests",
  ].join('; ')
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const nonce = criarNonceCsp()
  const csp = montarCsp(nonce)
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)
  const avancar = () => NextResponse.next({ request: { headers: requestHeaders } })
  const reescrever = (url: URL) =>
    NextResponse.rewrite(url, { request: { headers: requestHeaders } })
  const responder = (resposta: NextResponse) => {
    resposta.headers.set('Content-Security-Policy', csp)
    return resposta
  }

  // Modo manutenção global: usado antes de atualizações/migrações para o site
  // não quebrar no meio de uma troca. Saúde, cron e admin continuam acessíveis.
  if (manutencaoAtiva() && !rotaIsentaDeManutencao(pathname)) {
    if (pathname.startsWith('/api/')) {
      return responder(
        NextResponse.json(
          { erro: 'Sistema em manutenção. Tente novamente em instantes.' },
          {
            status: 503,
            headers: { 'Retry-After': '300', 'Cache-Control': 'no-store' },
          },
        ),
      )
    }
    const url = req.nextUrl.clone()
    url.pathname = '/manutencao'
    url.search = ''
    const resposta = NextResponse.redirect(url, 307)
    resposta.headers.set('Retry-After', '300')
    resposta.headers.set('Cache-Control', 'no-store')
    return responder(resposta)
  }

  // Sondagem de secrets/DB (ex.: /.env, /.git, /phpmyadmin) é registrada e
  // devolve 404; não redireciona para login nem revela nada.
  if (!pathname.startsWith('/api/v1/seguranca/') && PADRAO_SONDA.test(pathname)) {
    const destino = req.nextUrl.clone()
    destino.pathname = '/api/v1/seguranca/sonda'
    destino.search = `?rota=${encodeURIComponent(pathname)}`
    return responder(reescrever(destino))
  }

  // O login do admin e os callbacks OAuth são públicos; o resto do admin exige
  // o cookie próprio `sessao_admin` (a validação real fica no servidor).
  const adminLoginPublico =
    pathname === '/admin/login' ||
    pathname.startsWith('/admin/login/') ||
    pathname.startsWith('/api/v1/admin/auth/')
  if (adminLoginPublico) return responder(avancar())

  const adminProtegido =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/api/v1/admin/')
  if (adminProtegido) {
    if (req.cookies.has('sessao_admin')) return responder(avancar())
    if (pathname.startsWith('/api/')) {
      return responder(
        NextResponse.json(
          { erro: 'Sessão admin inválida ou expirada.' },
          { status: 401 },
        ),
      )
    }
    // O guard da página devolve 404; não redirecionar para revelar a entrada.
    return responder(avancar())
  }

  const publica = ROTAS_PUBLICAS.some(
    (rota) => pathname === rota || pathname.startsWith(`${rota}/`),
  )
  if (publica || req.cookies.has('sessao')) {
    return responder(limparCookiesAdmin(req, avancar()))
  }

  // Visitante sem sessão na raiz: a vitrine pública responde no mesmo
  // endereço. É um rewrite interno, então a URL digitada continua "/" e o
  // histórico do navegador não ganha uma entrada de redirecionamento.
  if (pathname === '/') {
    const url = req.nextUrl.clone()
    url.pathname = '/apresentacao'
    url.search = ''
    return responder(limparCookiesAdmin(req, reescrever(url)))
  }

  // API não deve ser redirecionada para uma página: o cliente espera JSON.
  if (pathname.startsWith('/api/')) {
    return responder(
      limparCookiesAdmin(req, NextResponse.json(ERRO_SESSAO_API, { status: 401 })),
    )
  }

  // Visitantes sem sessão começam pelo login. A tela de desenvolvimento
  // continua acessível quando solicitada diretamente.
  const url = req.nextUrl.clone()
  url.pathname = '/login'
  url.search = ''
  return responder(limparCookiesAdmin(req, NextResponse.redirect(url)))
}

export const config = {
  // Fora do middleware: assets do Next e arquivos com extensão no fim.
  matcher: ['/((?!_next/static|__next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)'],
}

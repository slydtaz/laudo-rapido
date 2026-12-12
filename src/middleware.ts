import { NextResponse, type NextRequest } from 'next/server'

/**
 * Únicas rotas acessíveis sem sessão: login (senha e Google), recuperação,
 * verificação, health, páginas legais (/privacidade, /termos, /cookies) e as
 * telas de bloqueio. `/registro`, `/planos`, `/o/:token` e todo o resto ficam
 * protegidos por padrão. A allowlist não roda aqui: o Edge só decide se há
 * cookie; a validação real acontece nos layouts e nas rotas.
 */
export const ROTAS_PUBLICAS = [
  '/login',
  '/em-desenvolvimento',
  '/manutencao',
  '/offline',
  '/esqueci-senha',
  '/redefinir-senha',
  '/verificar-email',
  '/convite',
  '/api/health',
  '/api/cron',
  '/api/v1/convites',
  '/api/v1/auth/demo-links',
  '/api/v1/auth/login',
  '/api/v1/auth/verificar',
  '/api/v1/auth/verificar/reenviar',
  '/api/v1/auth/senha/esqueci',
  '/api/v1/auth/senha/redefinir',
  '/api/v1/auth/google',
  '/api/v1/auth/google/callback',
  '/api/v1/auth/logout',
  '/privacidade',
  '/termos',
  '/cookies',
]

/** Espelha ERRO_SESSAO sem importar módulos de banco para o runtime do Edge. */
const ERRO_SESSAO_API = { erro: 'Sessão inválida ou expirada.' }

/**
 * Checagem leve, segura no Edge runtime: apenas a presença do cookie `sessao`.
 * A validação real (lookup + expiração + allowlist) é feita por `exigirAcesso`.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  const publica = ROTAS_PUBLICAS.some(
    (rota) => pathname === rota || pathname.startsWith(`${rota}/`),
  )
  if (publica || req.cookies.has('sessao')) {
    return NextResponse.next()
  }

  // API não deve ser redirecionada para uma página: o cliente espera JSON.
  if (pathname.startsWith('/api/')) {
    return NextResponse.json(ERRO_SESSAO_API, { status: 401 })
  }

  // Visitantes sem sessão começam pelo login. A tela de desenvolvimento
  // continua acessível quando solicitada diretamente.
  const url = req.nextUrl.clone()
  url.pathname = '/login'
  url.search = ''
  return NextResponse.redirect(url)
}

export const config = {
  // Fora do middleware: assets do Next e arquivos com extensão no fim.
  matcher: ['/((?!_next/static|__next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)'],
}

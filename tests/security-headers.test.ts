import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'

import { middleware } from '../src/middleware'
import nextConfig from '../next.config'

type RegraHeader = {
  source: string
  headers: { key: string; value: string }[]
}

type HeadersComContexto = (contexto: Record<string, never>) => Promise<RegraHeader[]>

describe('cabeçalhos de segurança', () => {
  it('aplica CSP e cabeçalhos de resposta em todas as rotas', async () => {
    const obterHeaders = nextConfig.headers as unknown as HeadersComContexto | undefined
    expect(obterHeaders).toBeTypeOf('function')

    const regras = await obterHeaders!({})
    expect(regras).toEqual(
      expect.arrayContaining([expect.objectContaining({ source: '/(.*)' })]),
    )

    const todos = regras.flatMap((regra) => regra.headers)
    const valor = (key: string) =>
      todos.find((header) => header.key.toLowerCase() === key.toLowerCase())?.value

    // CSP é gerada por requisição no middleware com nonce e strict-dynamic.
    const resposta = middleware(new NextRequest('http://localhost/login'))
    const csp = resposta.headers.get('Content-Security-Policy') ?? ''
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("connect-src 'self'")
    expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/)
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/)
    expect(csp).toContain("style-src 'self'")
    expect(csp).toContain("style-src-attr 'unsafe-inline'")

    expect(valor('X-Content-Type-Options')).toBe('nosniff')
    expect(valor('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(valor('X-Frame-Options')).toBe('DENY')
    expect(valor('Strict-Transport-Security')).toContain('max-age=')
    expect(valor('Permissions-Policy')).toContain('camera=()')
    expect(valor('Permissions-Policy')).toContain('microphone=()')

    const sw = regras.find((regra) => regra.source === '/sw.js')
    expect(
      sw?.headers.find((header) => header.key === 'Cache-Control')?.value,
    ).toContain('must-revalidate')
    const icone = regras.find((regra) => regra.source === '/icon-512.png')
    expect(
      icone?.headers.find((header) => header.key === 'Cache-Control')?.value,
    ).toContain('max-age=86400')
  })
})

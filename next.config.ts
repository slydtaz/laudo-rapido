import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Não anuncia o framework no cabeçalho X-Powered-By.
  poweredByHeader: false,
  // A rota de migração lê os arquivos SQL versionados em runtime.
  outputFileTracingIncludes: {
    '/api/cron/migracoes': ['./migrations/**/*.sql'],
  },
  async headers() {
    return [
      {
        source: '/admin/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'no-store, max-age=0' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          // A Content-Security-Policy é definida por requisição no middleware
          // (nonce + strict-dynamic), para não haver duas políticas conflitantes.
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ]
  },
}

export default nextConfig

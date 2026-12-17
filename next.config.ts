import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Não anuncia o framework no cabeçalho X-Powered-By.
  poweredByHeader: false,
  // Páginas dinâmicas (nonce por requisição) recebem metadados em streaming no
  // <body>; estes user agents esperam o metadata resolver e o recebem no <head>.
  // Base: HTML_LIMITED_BOT_UA_RE do Next 15.5 + Googlebot puro + HeadlessChrome
  // (UA do Lighthouse). Revisar a lista em upgrades do Next.
  htmlLimitedBots:
    /Googlebot|HeadlessChrome|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i,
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
        source: '/sw.js',
        headers: [
          // O navegador precisa revalidar o service worker para detectar updates.
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
        ],
      },
      {
        source: '/manifest.webmanifest',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=3600' }],
      },
      ...['/favicon.ico', '/favicon-48x48.png', '/favicon-96x96.png', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/brand/laudo-rapido-icon.png', '/og-image.png'].map(
        (source) => ({
          source,
          headers: [
            {
              key: 'Cache-Control',
              value: 'public, max-age=86400, stale-while-revalidate=604800',
            },
          ],
        }),
      ),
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
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
          },
        ],
      },
    ]
  },
}

export default nextConfig

import type { MetadataRoute } from 'next'

const BASE = 'https://laudo-rapido.vercel.app'

/**
 * Somente páginas públicas de apresentação e documentos legais entram no
 * índice. Rotas autenticadas, painéis, APIs e links opacos de entrega ficam
 * fora para não gastar rastreamento nem expor URLs privadas.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/documentos', '/login', '/registro'],
        disallow: [
          '/api/',
          '/admin',
          '/visitas',
          '/modelos',
          '/planos',
          '/configuracoes',
          '/conta',
          '/organizacao',
          '/organizacoes',
          '/feedback',
          '/compartilhados',
          '/laudos',
          '/m/',
          '/o/',
          '/convite/',
          '/em-desenvolvimento',
          '/manutencao',
          '/offline',
        ],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  }
}

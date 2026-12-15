import type { MetadataRoute } from 'next'

const BASE = 'https://laudo-rapido.vercel.app'

export default function sitemap(): MetadataRoute.Sitemap {
  const agora = new Date()
  return [
    {
      url: `${BASE}/`,
      lastModified: agora,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${BASE}/documentos?doc=privacidade`,
      lastModified: agora,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${BASE}/documentos?doc=termos`,
      lastModified: agora,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${BASE}/documentos?doc=cookies`,
      lastModified: agora,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ]
}

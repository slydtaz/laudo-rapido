import type { Metadata } from 'next'
import { headers } from 'next/headers'

import HomeApresentativa from '@/components/HomeApresentativa'
import { billingAtivo } from '@/lib/billing/config'

import './apresentacao.css'

/**
 * Vitrine pública do LaudoRápido.
 *
 * A rota `/` continua sendo a home do app logado. Quem chega sem sessão é
 * servido por esta página (o middleware reescreve internamente `/` para
 * `/apresentacao` sem trocar a URL), então aqui não há dados de usuário nem
 * chamada de API: só a apresentação honesta do produto.
 */
const BASE = 'https://laudo-rapido.vercel.app'

export const metadata: Metadata = {
  metadataBase: new URL(BASE),
  title: 'LaudoRápido - Laudo de visita técnica online e offline em PDF',
  description:
    'Registre a visita técnica, tire fotos, colha a assinatura do cliente na tela e gere o laudo em PDF. Funciona sem internet e sincroniza depois, com histórico, pastas e compartilhamento por permissão.',
  applicationName: 'LaudoRápido',
  keywords: [
    'laudo de visita técnica',
    'laudo técnico online',
    'laudo offline',
    'relatório de visita técnica',
    'laudo em PDF',
    'app de laudo técnico',
    'LaudoRápido',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'LaudoRápido - Laudo de visita técnica offline em PDF',
    description:
      'Laudos de visita técnica que funcionam sem internet: fotos, assinatura do cliente, PDF, histórico com pastas e equipe com permissões.',
    type: 'website',
    locale: 'pt_BR',
    url: '/',
    siteName: 'LaudoRápido',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'LaudoRápido — laudo de visita técnica pronto, mesmo sem internet',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LaudoRápido - Laudo de visita técnica offline em PDF',
    description:
      'Registre visitas técnicas com fotos e assinatura, mesmo sem internet, e entregue o laudo em PDF.',
    images: [
      {
        url: '/og-image.png',
        alt: 'LaudoRápido — laudo de visita técnica pronto, mesmo sem internet',
      },
    ],
  },
}

const DADOS_ESTRUTURADOS = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${BASE}/#organization`,
      name: 'LaudoRápido',
      url: `${BASE}/`,
      email: 'macedoartur1250@gmail.com',
      logo: {
        '@type': 'ImageObject',
        url: `${BASE}/icon-512.png`,
        contentUrl: `${BASE}/icon-512.png`,
        width: 512,
        height: 512,
        caption: 'LaudoRápido',
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${BASE}/#website`,
      url: `${BASE}/`,
      name: 'LaudoRápido',
      inLanguage: 'pt-BR',
      publisher: { '@id': `${BASE}/#organization` },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${BASE}/#app`,
      name: 'LaudoRápido',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: `${BASE}/`,
      description:
        'Aplicativo para registrar visitas técnicas com fotos e assinatura offline, gerar laudos em PDF e compartilhar por permissão.',
      image: `${BASE}/icon-512.png`,
      inLanguage: 'pt-BR',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
      publisher: { '@id': `${BASE}/#organization` },
    },
  ],
})

export default async function PaginaApresentacao() {
  const nonce = (await headers()).get('x-nonce') ?? undefined
  return (
    <>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: DADOS_ESTRUTURADOS }}
      />
      <HomeApresentativa billingAtivo={billingAtivo()} />
    </>
  )
}

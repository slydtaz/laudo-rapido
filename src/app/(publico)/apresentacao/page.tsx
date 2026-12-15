import type { Metadata } from 'next'

import HomeApresentativa from '@/components/HomeApresentativa'

import './apresentacao.css'

/**
 * Vitrine pública do LaudoRápido.
 *
 * A rota `/` continua sendo a home do app logado. Quem chega sem sessão é
 * servido por esta página (o middleware reescreve internamente `/` para
 * `/apresentacao` sem trocar a URL), então aqui não há dados de usuário nem
 * chamada de API: só a apresentação honesta do produto.
 */
export const metadata: Metadata = {
  metadataBase: new URL('https://laudo-rapido.vercel.app'),
  title: 'LaudoRápido — Laudos de visita técnica que funcionam sem internet',
  description:
    'Registre a visita técnica, tire fotos, colha a assinatura do cliente na tela e gere o laudo em PDF. Funciona offline e sincroniza depois, com histórico, pastas e compartilhamento por permissão.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'LaudoRápido — Laudos de visita técnica offline em PDF',
    description:
      'Laudos de visita técnica que funcionam sem internet: fotos, assinatura do cliente, PDF, histórico com pastas e equipe com permissões.',
    type: 'website',
    locale: 'pt_BR',
    url: '/',
    siteName: 'LaudoRápido',
  },
}

export default function PaginaApresentacao() {
  return <HomeApresentativa />
}

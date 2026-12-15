import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'

import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import RodapeLegal from '@/components/RodapeLegal'
import StatusBanco from '@/components/StatusBanco'
import ToastProvider from '@/components/ToastProvider'
import AmbientEffects from '@/components/AmbientEffects'

import './globals.css'

const sora = localFont({
  src: '../fonts/sora-latin.woff2',
  variable: '--font-sora',
  display: 'swap',
  weight: '400 700',
})

const dmSans = localFont({
  src: '../fonts/dm-sans-latin.woff2',
  variable: '--font-dm-sans',
  display: 'swap',
  weight: '400 700',
})

/** Aplica a preferência salva antes da primeira pintura, sem flash de tema. */
const SCRIPT_PREFERENCIAS = `(function(){try{
var p=JSON.parse(localStorage.getItem('laudo-rapido:preferencias:v1')||'{}');
var t=p.tema||'sistema';var e=window.matchMedia('(prefers-color-scheme: dark)').matches;
var r=document.documentElement;
r.dataset.theme=(t==='escuro'||(t==='sistema'&&e))?'escuro':'claro';
var pal=['ametista','oceano','floresta','ambar','grafite','rubi','rose','oliva'];
r.dataset.paleta=pal.indexOf(p.paleta)>=0?p.paleta:'ametista';
var m=p.movimento||(window.matchMedia('(prefers-reduced-motion: reduce)').matches?'reduzido':'completo');
r.dataset.motion=m==='reduzido'?'reduzido':'completo';
r.dataset.texto=(p.tamanhoTexto==='grande'||p.tamanhoTexto==='extra')?p.tamanhoTexto:'normal';
r.dataset.density=p.densidade==='compacta'?'compacta':'confortavel';
r.dataset.gradient=(p.gradiente==='intenso'||p.gradiente==='suave')?p.gradiente:'normal';
var i={ptBR:'pt-BR',en:'en',es:'es',fr:'fr',de:'de'};r.lang=i[p.idioma]||'pt-BR';
}catch(e){}})();`

export const metadata: Metadata = {
  metadataBase: new URL('https://laudo-rapido.vercel.app'),
  title: 'LaudoRápido',
  description:
    'Laudos de visita técnica offline, com fotos, assinatura do cliente e entrega em PDF.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'LaudoRápido',
    statusBarStyle: 'default',
  },
  icons: {
    icon: '/icon-192.png',
    apple: '/icon-192.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#0D0814',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // O middleware gera um nonce por requisição e o envia também no cabeçalho
  // CSP; o Next aplica o mesmo nonce nos scripts inline da hidratação.
  const nonce = (await headers()).get('x-nonce') ?? undefined

  return (
    // O script abaixo ajusta os atributos antes da pintura; o React não deve
    // reclamar da diferença entre o HTML do servidor e o estado inicial.
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${sora.variable} ${dmSans.variable}`}
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: SCRIPT_PREFERENCIAS }} />
      </head>
      <body>
        <a href="#conteudo" className="skip-link">
          Pular para o conteúdo
        </a>
        <AmbientEffects />
        <ProvedorPreferencias>
          <ToastProvider>
            <div id="conteudo" tabIndex={-1}>
              {children}
            </div>
            <StatusBanco />
            <RodapeLegal />
          </ToastProvider>
        </ProvedorPreferencias>
      </body>
    </html>
  )
}

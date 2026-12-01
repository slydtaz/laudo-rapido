'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { useT } from '@/lib/i18n/useT'

type IconeNome = 'nova' | 'historico' | 'configuracoes' | 'conta' | 'planos' | 'admin'

function IconeNav({ nome }: { nome: IconeNome }) {
  const comum = {
    width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.8,
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }

  switch (nome) {
    case 'nova': return <svg {...comum}><path d="M12 5v14M5 12h14" /></svg>
    case 'historico': return <svg {...comum}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    case 'configuracoes': return <svg {...comum}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
    case 'conta': return <svg {...comum}><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.2 3.1-4.8 7-4.8s6.2 1.6 7 4.8" /></svg>
    case 'planos': return <svg {...comum}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12.1V21" /></svg>
    case 'admin': return <svg {...comum}><path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z" /><path d="M9 12h6m-3-3v6" /></svg>
  }
}

export default function NavegacaoApp() {
  const pathname = usePathname()
  const t = useT()
  const itens: Array<{ href: string; rotulo: string; icone: IconeNome }> = [
    { href: '/visitas/nova', rotulo: t('homeAcao'), icone: 'nova' },
    { href: '/visitas', rotulo: t('historicoHome'), icone: 'historico' },
    { href: '/configuracoes', rotulo: t('configuracoes'), icone: 'configuracoes' },
    { href: '/conta', rotulo: t('contaTitulo'), icone: 'conta' },
    { href: '/planos', rotulo: t('planos'), icone: 'planos' },
    { href: '/admin', rotulo: t('adminPainel'), icone: 'admin' },
  ]

  return (
    <header className="app-topbar">
      <div className="app-topbar-inner">
        <Link href="/" className="app-brand" aria-label={t('voltarInicio')} aria-current={pathname === '/' ? 'page' : undefined}>
          <span className="app-brand-mark" aria-hidden="true">LR</span>
          <span className="app-brand-copy">
            <strong>{t('appNome')}</strong>
            <small>{t('homeEyebrow')}</small>
          </span>
        </Link>
        <nav className="app-nav" aria-label={t('appNome')}>
          {itens.map((item) => {
            const ativo = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <Link key={item.href} href={item.href} className="app-nav-link" aria-current={ativo ? 'page' : undefined}>
                <IconeNav nome={item.icone} />
                <span>{item.rotulo}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}

'use client'

import { useEffect, useState } from 'react'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

type EventoInstalacao = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function ehIos(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

/**
 * Instalação do PWA: captura o `beforeinstallprompt` do Chrome/Edge para que
 * o usuário instale pelo próprio app, em vez de depender do menu do navegador.
 * No iOS, mostra o caminho manual (Compartilhar → Adicionar à Tela de Início).
 */
export default function InstalarApp() {
  const t = useT()
  const [evento, setEvento] = useState<EventoInstalacao | null>(null)
  const [instalado, setInstalado] = useState(false)
  const [ios, setIos] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    setInstalado(Boolean(standalone))
    setIos(ehIos())

    const aoPrompt = (e: Event) => {
      e.preventDefault()
      setEvento(e as EventoInstalacao)
    }
    const aoInstalar = () => {
      setInstalado(true)
      setEvento(null)
    }
    window.addEventListener('beforeinstallprompt', aoPrompt)
    window.addEventListener('appinstalled', aoInstalar)
    return () => {
      window.removeEventListener('beforeinstallprompt', aoPrompt)
      window.removeEventListener('appinstalled', aoInstalar)
    }
  }, [])

  async function instalar() {
    if (!evento) return
    await evento.prompt()
    const escolha = await evento.userChoice.catch(() => null)
    if (escolha?.outcome === 'accepted') setInstalado(true)
    setEvento(null)
  }

  if (instalado) {
    return (
      <section className="settings-install-card" aria-label={t('pwaInstalarTitulo')}>
        <span className="settings-install-icon" aria-hidden="true">
          <Icon name="check" size={18} />
        </span>
        <div>
          <h2>{t('pwaInstaladoTitulo')}</h2>
          <p>{t('pwaInstaladoDica')}</p>
        </div>
      </section>
    )
  }

  if (!evento && !ios) return null

  return (
    <section className="settings-install-card" aria-label={t('pwaInstalarTitulo')}>
      <span className="settings-install-icon" aria-hidden="true">
        <Icon name="download" size={18} />
      </span>
      <div className="settings-install-copy">
        <h2>{t('pwaInstalarTitulo')}</h2>
        <p>{ios ? t('pwaInstalarIos') : t('pwaInstalarDica')}</p>
      </div>
      {evento ? (
        <button type="button" className="product-button product-button-primary" onClick={() => void instalar()}>
          <Icon name="download" size={15} />
          {t('pwaInstalarBotao')}
        </button>
      ) : null}
    </section>
  )
}

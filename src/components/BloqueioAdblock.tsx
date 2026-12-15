'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import Icon from '@/components/Icon'
import { detectarAdblock } from '@/lib/anuncios/detector'
import { useT } from '@/lib/i18n/useT'
import { usePlano } from '@/lib/saas/usePlano'

/**
 * No plano Gratuito, o app é mantido por anúncios discretos. Quando o
 * bloqueador cosmético é detectado, um diálogo impede o uso até o bloqueador
 * ser desativado (ou o usuário abrir a tela de planos). O servidor continua
 * sendo a fonte de verdade do plano; isto é apenas a camada de experiência.
 */
export default function BloqueioAdblock() {
  const t = useT()
  const pathname = usePathname()
  const { dados, carregando, erro } = usePlano()
  const [bloqueado, setBloqueado] = useState(false)
  const [verificando, setVerificando] = useState(false)
  const [aindaBloqueado, setAindaBloqueado] = useState(false)
  const botaoRef = useRef<HTMLButtonElement>(null)

  const gratuito = Boolean(dados?.plano.recursos.anuncios)

  useEffect(() => {
    if (carregando || erro || !gratuito) {
      setBloqueado(false)
      return
    }
    let vivo = true
    void detectarAdblock().then((resultado) => {
      if (!vivo) return
      setBloqueado(resultado)
    })
    return () => {
      vivo = false
    }
  }, [carregando, erro, gratuito])

  const visivel = bloqueado && pathname !== '/planos'

  useEffect(() => {
    if (!visivel) return
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    botaoRef.current?.focus()
    return () => {
      document.body.style.overflow = overflowAnterior
    }
  }, [visivel])

  async function verificarNovamente() {
    if (verificando) return
    setVerificando(true)
    setAindaBloqueado(false)
    try {
      const resultado = await detectarAdblock(220)
      setBloqueado(resultado)
      setAindaBloqueado(resultado)
    } finally {
      setVerificando(false)
    }
  }

  if (!visivel) return null

  return (
    <div className="adblock-overlay" role="presentation">
      <section
        className="adblock-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="adblock-titulo"
        aria-describedby="adblock-texto"
      >
        <span className="adblock-icone" aria-hidden="true">
          <Icon name="lock-keyhole" size={24} />
        </span>
        <p className="adblock-selo">{t('appNome')}</p>
        <h2 id="adblock-titulo">{t('adblockTitulo')}</h2>
        <p id="adblock-texto" className="adblock-texto">
          {t('adblockTexto')}
        </p>
        <p className="adblock-passos">{t('adblockPassos')}</p>

        {aindaBloqueado && (
          <p className="adblock-aviso" role="alert">
            {t('adblockAindaBloqueado')}
          </p>
        )}

        <div className="adblock-acoes">
          <button
            ref={botaoRef}
            type="button"
            className="btn btn-primary adblock-verificar"
            onClick={() => void verificarNovamente()}
            disabled={verificando}
          >
            {verificando ? t('adblockVerificando') : t('adblockVerificar')}
          </button>
          <Link href="/planos" className="btn btn-ghost adblock-planos">
            {t('adblockVerPlanos')}
          </Link>
        </div>
      </section>
    </div>
  )
}

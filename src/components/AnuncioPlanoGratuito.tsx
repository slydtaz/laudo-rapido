'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import Icon from '@/components/Icon'
import { detectarAdblock } from '@/lib/anuncios/detector'
import { useT } from '@/lib/i18n/useT'
import type { FormatoAnuncio, PosicaoAnuncio } from '@/lib/saas/anuncios-tipos'
import { usePlano } from '@/lib/saas/usePlano'

function postarEvento(anuncioId: string, tipo: 'impressao' | 'clique') {
  void fetch('/api/v1/anuncios/evento', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ anuncioId, tipo }),
    keepalive: true,
  }).catch(() => {})
}

/**
 * Slot de anúncio first-party do plano Gratuito. Nunca aparece em laudo, PDF,
 * entrega pública ou fluxo de assinatura; o próprio local decide a posição.
 */
export default function AnuncioPlanoGratuito({
  posicao,
  formato,
}: {
  posicao: PosicaoAnuncio
  formato?: FormatoAnuncio
}) {
  const t = useT()
  const { dados, carregando, erro } = usePlano()
  const [bloqueado, setBloqueado] = useState(false)
  const [detectado, setDetectado] = useState(false)
  const [fechado, setFechado] = useState(false)
  const impressaoRegistrada = useRef(false)

  const gratuito = dados?.plano.id === 'gratuito'
  const exibeAnuncios = Boolean(dados?.plano.recursos.anuncios)

  useEffect(() => {
    if (!gratuito || !exibeAnuncios || erro) return

    let vivo = true
    void detectarAdblock().then((resultado) => {
      if (!vivo) return
      setBloqueado(resultado)
      setDetectado(true)
    })

    return () => {
      vivo = false
    }
  }, [gratuito, exibeAnuncios, erro])

  const doBanco = dados?.anuncios?.[posicao]?.[0] ?? null

  useEffect(() => {
    if (!doBanco || !detectado || bloqueado || fechado || impressaoRegistrada.current) return
    impressaoRegistrada.current = true
    postarEvento(doBanco.id, 'impressao')
  }, [doBanco, detectado, bloqueado, fechado])

  // Sem anúncio ativo cadastrado não há fallback promocional de planos.
  if (carregando || erro || !gratuito || !exibeAnuncios || fechado || !doBanco) return null
  const anuncio = doBanco
  const formatoFinal = formato ?? anuncio.formato

  const externo = /^https?:\/\//i.test(anuncio.ctaUrl)
  const registrarClique = () => {
    if (doBanco) postarEvento(doBanco.id, 'clique')
  }

  return (
    <aside
      className={`patrocinio-slot patrocinio-slot-${formatoFinal}`}
      aria-label={t('anuncioRotulo')}
      data-patrocinio-slot={posicao}
    >
      <span className="patrocinio-etiqueta">{t('anuncioRotulo')}</span>

      {bloqueado ? (
        <div className="patrocinio-bloqueado" role="status">
          <div>
            <strong>{t('anuncioBloqueadoTitulo')}</strong>
            <p>{t('anuncioBloqueadoTexto')}</p>
          </div>
          <Link href="/planos" className="patrocinio-cta">
            {t('anuncioBloqueadoCta')}
          </Link>
        </div>
      ) : (
        <div className="patrocinio-conteudo">
          {anuncio.imagemUrl ? (
            <img
              className="patrocinio-imagem"
              src={anuncio.imagemUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
            />
          ) : null}

          <div className="patrocinio-copia">
            {anuncio.rotulo ? <small>{anuncio.rotulo}</small> : null}
            <strong>{anuncio.titulo}</strong>
            <p>{anuncio.corpo}</p>
          </div>

          {externo ? (
            <a
              className="patrocinio-cta"
              href={anuncio.ctaUrl}
              target="_blank"
              rel="noreferrer sponsored"
              onClick={registrarClique}
            >
              {anuncio.ctaLabel}
            </a>
          ) : (
            <Link className="patrocinio-cta" href={anuncio.ctaUrl} onClick={registrarClique}>
              {anuncio.ctaLabel}
            </Link>
          )}
        </div>
      )}

      <button
        type="button"
        className="patrocinio-fechar"
        onClick={() => setFechado(true)}
        aria-label={t('anuncioFechar')}
      >
        <Icon name="x" size={14} />
      </button>
    </aside>
  )
}

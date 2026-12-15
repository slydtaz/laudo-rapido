'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'
import { CATALOGO_PLANOS, type IdPlano } from '@/lib/saas/planos'
import { usePlano } from '@/lib/saas/usePlano'

type RespostaCheckout = {
  ok?: boolean
  url?: string
  erro?: string
}

/**
 * Quando `BILLING_ATIVO` + chave Asaas não estão configurados, a tela fica
 * bloqueada no card "Planos pagos chegando em breve". Com o billing ligado,
 * mostra o catálogo e inicia o Checkout hospedado do Asaas.
 */
export default function PlanosPage() {
  const t = useT()
  const { dados, carregando, recarregar } = usePlano()
  const [ocupado, setOcupado] = useState<IdPlano | null>(null)
  const [cancelando, setCancelando] = useState(false)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const planoAtual = dados?.plano.id ?? null
  const nomeAtual = CATALOGO_PLANOS.find((plano) => plano.id === planoAtual)?.nome
  const billingAtivo = Boolean(dados?.billing?.ativo)
  const gerenciada = Boolean(dados?.assinatura?.gerenciada)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const status = new URLSearchParams(window.location.search).get('billing')
    if (status === 'sucesso') setAviso(t('planosBillingSucesso'))
    else if (status === 'cancelado') setAviso(t('planosBillingCancelado'))
    else if (status === 'expirado') setAviso(t('planosBillingExpirado'))
  }, [t])

  async function assinar(planoId: IdPlano) {
    if (ocupado || (planoId !== 'pro' && planoId !== 'equipe')) return
    setErroAcao(null)
    setAviso(null)
    setOcupado(planoId)
    try {
      const resposta = await fetch('/api/v1/planos/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ planoId }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as RespostaCheckout
      if (!resposta.ok || typeof corpo.url !== 'string') {
        throw new Error(corpo.erro ?? t('planosBillingErro'))
      }
      window.location.href = corpo.url
    } catch (falha) {
      setErroAcao(falha instanceof Error ? falha.message : t('planosBillingErro'))
      setOcupado(null)
    }
  }

  async function cancelarAssinatura() {
    if (cancelando) return
    if (typeof window !== 'undefined' && !window.confirm(t('planosBillingCancelarConfirmar'))) {
      return
    }
    setErroAcao(null)
    setAviso(null)
    setCancelando(true)
    try {
      const resposta = await fetch('/api/v1/planos/cancelar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? t('planosBillingCancelarErro'))
      setAviso(t('planosBillingCancelada'))
      recarregar?.()
    } catch (falha) {
      setErroAcao(falha instanceof Error ? falha.message : t('planosBillingCancelarErro'))
    } finally {
      setCancelando(false)
    }
  }

  return (
    <main className="plans-page">
      <header className="plans-page-heading">
        <div>
          <p className="eyebrow">{t('appNome')}</p>
          <h1>{t('planosTitulo')}</h1>
          <p>{t('planosSubtitulo')}</p>
        </div>
      </header>

      {!billingAtivo ? (
        <section className="plans-blocked" aria-labelledby="planos-em-breve-titulo">
          <span className="plans-blocked-icon" aria-hidden="true">
            <Icon name="lock-keyhole" size={26} />
          </span>
          <p className="plans-card-kicker">{t('planosEmBreveSelo')}</p>
          <h2 id="planos-em-breve-titulo">{t('planosEmBreveTitulo')}</h2>
          <p className="plans-blocked-text">{t('planosEmBreveTexto')}</p>
          <p className="plans-blocked-text">{t('planosEmBreveGratuito')}</p>
          {!carregando && nomeAtual && (
            <p className="plans-blocked-current">
              {t('planosEmBreveAtual', { plano: t(nomeAtual) })}
            </p>
          )}
          <Link href="/" className="btn btn-primary plans-blocked-back">
            {t('planosEmBreveVoltar')}
          </Link>
        </section>
      ) : (
        <>
          {aviso && (
            <p className="plans-reference-note" role="status">
              <Icon name="info" size={17} />
              <span>{aviso}</span>
            </p>
          )}
          {erroAcao && (
            <p className="product-disabled-note" role="alert">
              {erroAcao}
            </p>
          )}
          <p className="plans-reference-note">
            <Icon name="info" size={17} />
            <span>{t('planosBillingReferencia')}</span>
          </p>

          <section className="plans-grid" aria-label={t('planosTitulo')}>
            {CATALOGO_PLANOS.map((plano) => {
              const atual = planoAtual === plano.id
              const liberado =
                plano.id === 'gratuito' ||
                plano.id === 'empresas' ||
                Boolean(dados?.billing?.planos?.includes(plano.id as 'pro' | 'equipe'))
              const itens = t(plano.itens)
                .split(';')
                .map((item) => item.trim())
                .filter(Boolean)
              const processando = ocupado === plano.id

              return (
                <article
                  className={plano.destaque ? 'plans-card is-featured' : 'plans-card'}
                  key={plano.id}
                >
                  {plano.destaque && <span className="plans-ribbon">{t('planoMais')}</span>}
                  <div className="plans-card-top">
                    <h2>{t(plano.nome)}</h2>
                    <p className="plans-description">{t(plano.dica)}</p>
                  </div>
                  <p className="plans-price">
                    <strong>{t(plano.preco)}</strong>
                    {!plano.semPeriodo && <span>{t('planoPorMes')}</span>}
                  </p>
                  <p className="plans-included-label">{t('planosBillingGratuitoIncluido')}</p>
                  <ul className="plans-features" role="list">
                    {itens.map((item) => (
                      <li key={item}>
                        <span aria-hidden="true">
                          <Icon name="check" size={10} />
                        </span>
                        {item}
                      </li>
                    ))}
                  </ul>

                  {atual ? (
                    <span className="btn btn-soft plans-cta plans-cta-atual" aria-current="true">
                      {t('planosCtaAtual')}
                    </span>
                  ) : plano.id === 'empresas' ? (
                    <a
                      className="btn btn-soft plans-cta"
                      href="mailto:macedoartur1250@gmail.com?subject=LaudoR%C3%A1pido%20Enterprise"
                    >
                      {t('planosBillingFalar')}
                    </a>
                  ) : plano.id === 'gratuito' ? (
                    <span className="btn btn-soft plans-cta plans-cta-atual">
                      {t('planosBillingGratuitoIncluido')}
                    </span>
                  ) : liberado ? (
                    <button
                      type="button"
                      className={
                        plano.destaque
                          ? 'btn btn-primary plans-cta'
                          : 'btn btn-soft plans-cta'
                      }
                      disabled={ocupado !== null}
                      onClick={() => void assinar(plano.id)}
                    >
                      {processando
                        ? t('planosBillingProcessando')
                        : t('planosBillingAssinar', { plano: t(plano.nome) })}
                    </button>
                  ) : (
                    <span className="btn btn-soft plans-cta plans-cta-atual">
                      {t('planosEmBreveSelo')}
                    </span>
                  )}
                </article>
              )
            })}
          </section>

          {gerenciada && (
            <section className="plans-reference-note" aria-label={t('planosBillingGerenciada')}>
              <Icon name="shield-check" size={17} />
              <span>{t('planosBillingGerenciada')}</span>
              <button
                type="button"
                className="btn btn-ghost plans-cancelar"
                onClick={() => void cancelarAssinatura()}
                disabled={cancelando}
              >
                {cancelando ? t('planosCtaCarregando') : t('planosBillingCancelar')}
              </button>
            </section>
          )}
        </>
      )}
    </main>
  )
}

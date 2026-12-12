'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import BotaoCopiar from '@/components/BotaoCopiar'
import { useToast } from '@/components/ToastProvider'
import type { LinkDemo } from '@/lib/auth/email'
import { useT } from '@/lib/i18n/useT'
import { executarOtimista } from '@/lib/ui/acao-otimista'

export default function PaginaVerificarEmail() {
  const t = useT()
  const { avisar } = useToast()
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'erro' | 'sem-token'>('carregando')
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [erroCodigo, setErroCodigo] = useState('')
  const [verificando, setVerificando] = useState(false)
  const [reenviado, setReenviado] = useState(false)
  const [demoLink, setDemoLink] = useState<LinkDemo | null>(null)
  // No StrictMode de desenvolvimento o efeito monta duas vezes; um token de
  // uso único não pode ser consumido duas vezes sob pena de virar "erro".
  const processado = useRef(false)

  async function carregarDemo(filtroEmail?: string) {
    try {
      const caixa = await fetch(
        `/api/v1/auth/demo-links?email=${encodeURIComponent(filtroEmail?.trim() || '')}`,
      )
      if (!caixa.ok) return
      const corpo = (await caixa.json().catch(() => ({}))) as { links?: LinkDemo[] }
      const links = Array.isArray(corpo.links) ? corpo.links : []
      const filtro = filtroEmail?.trim().toLowerCase()
      const candidatos = links.filter(
        (item) =>
          item.tipo === 'verificar_email' &&
          (!filtro || item.email.toLowerCase() === filtro),
      )
      setDemoLink(candidatos[0] ?? null)
    } catch {
      // Em produção a rota responde 404; a tela segue sem a caixa demo.
    }
  }

  useEffect(() => {
    if (processado.current) {
      return
    }
    processado.current = true
    const token = new URLSearchParams(window.location.search).get('token')
    if (!token) {
      setEstado('sem-token')
      void carregarDemo()
      return
    }

    void executarOtimista({
      aplicar: () => undefined,
      executar: async () => {
        const resposta = await fetch('/api/v1/auth/verificar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        })
        if (!resposta.ok) {
          throw new Error(t('verificarErro'))
        }
        setEstado('ok')
      },
      aoErro: () => setEstado('erro'),
    })
  }, [t])

  async function verificarCodigo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (verificando) return
    setVerificando(true)
    setErroCodigo('')

    try {
      const resposta = await fetch('/api/v1/auth/verificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, codigo }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) {
        throw new Error(corpo.erro ?? t('verificarCodigoErro'))
      }
      setEstado('ok')
      avisar(t('verificarSucesso'), 'info')
    } catch (falha) {
      setErroCodigo(
        falha instanceof Error ? falha.message : t('verificarCodigoErro'),
      )
    } finally {
      setVerificando(false)
    }
  }

  async function reenviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    await executarOtimista({
      aplicar: () => undefined,
      executar: async () => {
        const resposta = await fetch('/api/v1/auth/verificar/reenviar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        })
        if (!resposta.ok) {
          throw new Error(t('verificarErro'))
        }
        setReenviado(true)
        await carregarDemo(email)
        avisar(t('verificarReenviado'), 'info')
      },
      aoErro: () => avisar(t('verificarErro'), 'erro'),
    })
  }

  return (
    <main className="auth-page auth-page-recovery">
      <section className="auth-brand-panel auth-brand-panel-muted hidden flex-col justify-center gap-4 rounded-2xl p-10 lg:flex">
        <p className="eyebrow">{t('appNome')}</p>
        <p className="font-display text-3xl leading-tight tracking-tight">{t('verificarTitulo')}</p>
      </section>

      <section className="card reveal auth-card p-6 sm:p-8">
        <h1>{t('verificarTitulo')}</h1>

        {estado === 'carregando' && (
          <p role="status" className="mt-6 text-sm text-muted">
            {t('carregando')}
          </p>
        )}
        {estado === 'ok' && (
          <>
            <p role="status" className="mt-6 rounded-xl bg-surface-2 p-4 text-sm font-medium">
              {t('verificarSucesso')}
            </p>
            <Link href="/login" className="btn btn-primary mt-6 w-full">
              {t('verificarLogin')}
            </Link>
          </>
        )}

        {estado !== 'ok' && estado !== 'carregando' && (
          <>
            <p
              role={estado === 'erro' ? 'alert' : 'status'}
              className={
                estado === 'erro'
                  ? 'mt-6 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger'
                  : 'mt-3 text-sm leading-relaxed text-muted'
              }
            >
              {estado === 'erro' ? t('verificarErro') : t('verificarSemToken')}
            </p>

            <form onSubmit={verificarCodigo} className="mt-7 space-y-4">
              <div>
                <label htmlFor="email-codigo" className="label">
                  {t('verificarEmailLabel')}
                </label>
                <input
                  id="email-codigo"
                  type="email"
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  required
                  autoComplete="email"
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="codigo" className="label">
                  {t('verificarCodigoLabel')}
                </label>
                <input
                  id="codigo"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={codigo}
                  onChange={(evento) =>
                    setCodigo(evento.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  required
                  autoComplete="one-time-code"
                  className="input auth-codigo-input"
                  placeholder="000000"
                />
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {t('verificarCodigoDica')}
                </p>
              </div>
              <button type="submit" className="btn btn-primary w-full" disabled={verificando || codigo.length !== 6}>
                {verificando ? t('carregando') : t('verificarCodigoBotao')}
              </button>
              {erroCodigo && (
                <p role="alert" className="text-sm text-danger">
                  {erroCodigo}
                </p>
              )}
            </form>

            <div className="divider my-6" />
            <form onSubmit={reenviar} className="space-y-4">
              <div>
                <label htmlFor="email" className="label">
                  {t('verificarEmailLabel')}
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  required
                  autoComplete="email"
                  className="input"
                />
              </div>
              <button type="submit" className="btn btn-soft w-full">
                {t('verificarReenviar')}
              </button>
              {reenviado && (
                <p role="status" className="text-xs leading-relaxed text-muted">
                  {t('verificarReenviado')}
                </p>
              )}
            </form>

            {demoLink && (
              <div className="auth-email-demo">
                <div className="auth-email-demo-cabecalho">
                  <div>
                    <strong>{t('verificarDemoTitulo')}</strong>
                    <small>{demoLink.assunto}</small>
                  </div>
                  <span className="product-status product-status-muted">{demoLink.email}</span>
                </div>

                <div className="auth-codigo">
                  <div>
                    <small>{t('verificarCodigoLabel')}</small>
                    <strong>{demoLink.codigo}</strong>
                  </div>
                  <BotaoCopiar
                    valor={demoLink.codigo}
                    rotulo={t('verificarCopiarCodigo')}
                    copiadoRotulo={t('verificarCopiado')}
                    className="btn btn-soft"
                  />
                </div>

                <div className="auth-email-demo-link">
                  <code>{demoLink.link}</code>
                  <BotaoCopiar
                    valor={demoLink.link}
                    rotulo={t('verificarCopiarLink')}
                    copiadoRotulo={t('verificarCopiado')}
                    className="btn btn-soft"
                  />
                </div>

                <small>{t('verificarDemoDica')}</small>
              </div>
            )}
          </>
        )}

        <div className="divider my-6" />
        <Link href="/login" className="link inline-flex min-h-11 items-center">
          {t('verificarLogin')}
        </Link>
      </section>
    </main>
  )
}

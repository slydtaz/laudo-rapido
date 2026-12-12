'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'

import BotaoCopiar from '@/components/BotaoCopiar'
import { useToast } from '@/components/ToastProvider'
import type { LinkDemo } from '@/lib/auth/email'
import { useT } from '@/lib/i18n/useT'
import { executarOtimista } from '@/lib/ui/acao-otimista'

export default function PaginaRedefinirSenha() {
  const t = useT()
  const { avisar } = useToast()
  const [token, setToken] = useState('')
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState(false)
  const [demoLink, setDemoLink] = useState<LinkDemo | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const tokenUrl = params.get('token') ?? ''
    const emailUrl = params.get('email') ?? ''
    setToken(tokenUrl)
    setEmail(emailUrl)
    if (tokenUrl) return

    void fetch(
      `/api/v1/auth/demo-links?email=${encodeURIComponent(emailUrl)}`,
    )
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((corpo: { links?: LinkDemo[] } | null) => {
        const links = Array.isArray(corpo?.links) ? corpo.links : []
        const candidatos = links.filter(
          (item) =>
            item.tipo === 'redefinir_senha' &&
            (!emailUrl || item.email.toLowerCase() === emailUrl.toLowerCase()),
        )
        setDemoLink(candidatos[0] ?? null)
      })
      .catch(() => undefined)
  }, [])

  async function redefinir(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (senha !== confirmacao) {
      setErro(t('redefinirDiferente'))
      return
    }
    avisar(t('carregando'), 'info')

    await executarOtimista({
      aplicar: () => {
        setErro('')
        return undefined
      },
      executar: async () => {
        const corpoEnvio = token
          ? { token, senha }
          : { email, codigo, senha }
        const resposta = await fetch('/api/v1/auth/senha/redefinir', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(corpoEnvio),
        })
        const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
        if (!resposta.ok) {
          throw new Error(corpo.erro ?? t('redefinirErro'))
        }
        setSucesso(true)
      },
      aoErro: (falha) => {
        const mensagem = falha instanceof Error ? falha.message : t('redefinirErro')
        setErro(mensagem)
        avisar(mensagem, 'erro')
      },
    })
  }

  const usandoCodigo = token.length === 0

  return (
    <main className="auth-page auth-page-recovery">
      <section className="auth-brand-panel auth-brand-panel-muted hidden flex-col justify-center gap-4 rounded-2xl p-10 lg:flex">
        <p className="eyebrow">{t('appNome')}</p>
        <p className="font-display text-3xl leading-tight tracking-tight">{t('redefinirTitulo')}</p>
      </section>

      <section className="card reveal auth-card p-6 sm:p-8">
        <h1>{t('redefinirTitulo')}</h1>

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {erro}
          </p>
        )}
        {sucesso && (
          <>
            <p role="status" className="mt-6 rounded-xl bg-surface-2 p-4 text-sm font-medium">
              {t('redefinirSucesso')}
            </p>
            <Link href="/login" className="btn btn-primary mt-6 w-full">
              {t('redefinirLogin')}
            </Link>
          </>
        )}

        {!sucesso && (
          <>
            {usandoCodigo && (
              <p className="mt-3 text-sm leading-relaxed text-muted">
                {t('redefinirSemToken')}
              </p>
            )}

            {usandoCodigo && demoLink && (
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
              </div>
            )}

            <form onSubmit={redefinir} className="mt-8 space-y-5">
              {usandoCodigo && (
                <>
                  <div>
                    <label htmlFor="email" className="label">
                      {t('redefinirEmailLabel')}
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
                  </div>
                </>
              )}
              <div>
                <label htmlFor="senha" className="label">
                  {t('redefinirSenha')}
                </label>
                <input
                  id="senha"
                  type="password"
                  value={senha}
                  onChange={(evento) => setSenha(evento.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="confirmacao" className="label">
                  {t('redefinirConfirmacao')}
                </label>
                <input
                  id="confirmacao"
                  type="password"
                  value={confirmacao}
                  onChange={(evento) => setConfirmacao(evento.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="input"
                />
              </div>
              <button type="submit" className="btn btn-primary w-full">
                {t('redefinirBotao')}
              </button>
            </form>
          </>
        )}

        <div className="divider my-6" />
        <Link href="/login" className="link inline-flex min-h-11 items-center">
          {t('redefinirLogin')}
        </Link>
      </section>
    </main>
  )
}

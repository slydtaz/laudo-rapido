'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'

import BotaoGoogle from '@/components/BotaoGoogle'
import { useToast } from '@/components/ToastProvider'
import { useT } from '@/lib/i18n/useT'

export default function FormularioLogin() {
  const router = useRouter()
  const t = useT()
  const { avisar } = useToast()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [codigo2FA, setCodigo2FA] = useState('')
  const [requer2FA, setRequer2FA] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('oauth2fa') === '1') setRequer2FA(true)
  }, [])

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      const resposta = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string; requer2FA?: boolean }
      if (!resposta.ok) throw new Error(corpo.erro ?? t('loginErroCredenciais'))
      if (corpo.requer2FA) {
        setRequer2FA(true)
        avisar(t('login2faSubtitulo'), 'info')
        return
      }
      router.push('/')
      router.refresh()
    } catch (falha) {
      const mensagem = falha instanceof Error ? falha.message : t('loginErroServidor')
      setErro(mensagem)
      avisar(mensagem, 'erro')
    } finally {
      setEnviando(false)
    }
  }

  async function verificarSegundoFator(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      const resposta = await fetch('/api/v1/auth/2fa/verificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigo2FA }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? t('loginErroCredenciais'))
      router.push('/')
      router.refresh()
    } catch (falha) {
      const mensagem = falha instanceof Error ? falha.message : t('loginErroServidor')
      setErro(mensagem)
      avisar(mensagem, 'erro')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="grid items-stretch gap-6 lg:min-h-[80dvh] lg:grid-cols-[1fr_minmax(0,28rem)]">
      <section
        className="relative hidden overflow-hidden rounded-2xl p-10 text-on-brand lg:flex lg:flex-col lg:justify-between"
        style={{ background: 'var(--brand)' }}
      >
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-11 place-items-center rounded-xl bg-on-brand/15 font-display text-sm font-bold">LR</span>
          <span className="font-display font-semibold">{t('appNome')}</span>
        </div>
        <div className="max-w-md">
          <p className="font-display text-3xl leading-tight tracking-tight">{t('homeTitulo')}</p>
          <p className="mt-4 text-sm leading-relaxed opacity-90">{t('homeSubtitulo')}</p>
        </div>
        <p className="text-xs opacity-70">{t('planosAviso')}</p>
      </section>

      <section className="card reveal p-6 sm:p-8">
        <h1>{requer2FA ? t('login2faTitulo') : t('loginTitulo')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {requer2FA ? t('login2faSubtitulo') : t('loginSubtitulo')}
        </p>
        {!requer2FA && (
          <aside role="status" className="card mt-4 p-4 text-sm">
            <p className="font-semibold">{t('loginAvisoManutencaoTitulo')}</p>
            <p className="mt-1 text-muted">{t('loginAvisoManutencaoTexto')}</p>
          </aside>
        )}

        <form onSubmit={requer2FA ? verificarSegundoFator : entrar} className="mt-8 space-y-5">
          {!requer2FA ? (
            <>
              <div>
                <label htmlFor="email" className="label">{t('loginEmail')}</label>
                <input id="email" type="email" value={email} onChange={(evento) => setEmail(evento.target.value)} required autoComplete="email" className="input" />
              </div>
              <div>
                <label htmlFor="senha" className="label">{t('loginSenha')}</label>
                <input id="senha" type="password" value={senha} onChange={(evento) => setSenha(evento.target.value)} required autoComplete="current-password" className="input" />
              </div>
            </>
          ) : (
            <div>
              <label htmlFor="codigo2fa" className="label">{t('login2faCodigo')}</label>
              <input
                id="codigo2fa"
                type="text"
                inputMode="text"
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                value={codigo2FA}
                onChange={(evento) => setCodigo2FA(evento.target.value.toUpperCase())}
                required
                maxLength={29}
                className="input font-mono tracking-wide"
                autoFocus
              />
              <p className="mt-2 text-xs leading-relaxed text-muted">{t('login2faAjuda')}</p>
            </div>
          )}
          {erro && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{erro}</p>}
          <button type="submit" disabled={enviando} className="btn btn-primary w-full">
            {enviando ? t('carregando') : requer2FA ? t('login2faBotao') : t('loginBotao')}
          </button>
          {requer2FA && (
            <button type="button" className="btn btn-ghost w-full" onClick={() => { setRequer2FA(false); setCodigo2FA(''); setErro('') }}>
              {t('login2faVoltar')}
            </button>
          )}
        </form>

        {!requer2FA && (
          <>
            <div className="divider my-6" />
            <div className="space-y-3">
              <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted">{t('googleOu')}</p>
              <BotaoGoogle />
              <p className="text-center text-xs leading-relaxed text-muted">{t('googleDemoAviso')}</p>
            </div>
          </>
        )}

        <p className="mt-6 text-xs leading-relaxed text-muted">
          {t('loginAvisoLegal')}{' '}<Link href="/privacidade" className="link">{t('legalRodapePrivacidade')}</Link>{' · '}<Link href="/termos" className="link">{t('legalRodapeTermos')}</Link>
        </p>
        <div className="divider my-6" />
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link href="/" className="link inline-flex min-h-11 items-center">{t('voltarInicio')}</Link>
          <Link href="/planos" className="link inline-flex min-h-11 items-center">{t('planos')}</Link>
        </div>
      </section>
    </main>
  )
}

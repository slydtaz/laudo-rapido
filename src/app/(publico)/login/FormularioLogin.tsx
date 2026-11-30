'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'

import BotaoGoogle from '@/components/BotaoGoogle'
import { useToast } from '@/components/ToastProvider'
import { useT } from '@/lib/i18n/useT'
import { executarOtimista } from '@/lib/ui/acao-otimista'

export default function FormularioLogin() {
  const router = useRouter()
  const t = useT()
  const { avisar } = useToast()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [modo2FA, setModo2FA] = useState(false)
  const [desafio2FA, setDesafio2FA] = useState('')
  const [codigo2FA, setCodigo2FA] = useState('')

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('oauth2fa') === '1') {
      setModo2FA(true)
    }
  }, [])

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    avisar(t('carregando'), 'info')

    let desafioEmitido = ''
    await executarOtimista({
      aplicar: () => {
        setErro('')
        return erro
      },
      executar: async () => {
        const resposta = await fetch('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, senha }),
        })
        const corpo = (await resposta.json().catch(() => ({}))) as {
          erro?: string
          requer2FA?: boolean
          desafio?: string
        }
        if (!resposta.ok) throw new Error(corpo.erro ?? t('loginErroCredenciais'))
        if (corpo.requer2FA && corpo.desafio) desafioEmitido = corpo.desafio
      },
      desfazer: (erroAnterior) => setErro(erroAnterior),
      aoSucesso: () => {
        if (desafioEmitido) {
          setDesafio2FA(desafioEmitido)
          setModo2FA(true)
          return
        }
        router.push('/')
        router.refresh()
      },
      aoErro: (falha) => {
        const mensagem = falha instanceof Error ? falha.message : t('loginErroServidor')
        setErro(mensagem)
        avisar(mensagem, 'erro')
      },
    })
  }

  async function verificarSegundoFator(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setErro('')
    try {
      const resposta = await fetch('/api/v1/auth/2fa/verificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(desafio2FA ? { desafio: desafio2FA } : {}),
          codigo: codigo2FA,
        }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? t('loginErroCredenciais'))
      router.push('/')
      router.refresh()
    } catch (falha) {
      const mensagem = falha instanceof Error ? falha.message : t('loginErroServidor')
      setErro(mensagem)
      avisar(mensagem, 'erro')
    }
  }

  return (
    <main className="grid items-stretch gap-6 lg:min-h-[80dvh] lg:grid-cols-[1fr_minmax(0,28rem)]">
      <section
        className="relative hidden overflow-hidden rounded-2xl p-10 text-on-brand lg:flex lg:flex-col lg:justify-between"
        style={{ background: 'var(--brand)' }}
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-11 place-items-center rounded-xl bg-on-brand/15 font-display text-sm font-bold"
          >
            LR
          </span>
          <span className="font-display font-semibold">{t('appNome')}</span>
        </div>
        <div className="max-w-md">
          <p className="font-display text-3xl leading-tight tracking-tight">
            {t('homeTitulo')}
          </p>
          <p className="mt-4 text-sm leading-relaxed opacity-90">{t('homeSubtitulo')}</p>
        </div>
        <p className="text-xs opacity-70">{t('planosAviso')}</p>
      </section>

      <section className="card reveal p-6 sm:p-8">
        <h1>{t('loginTitulo')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t('loginSubtitulo')}</p>

        <aside role="status" className="card mt-4 p-4 text-sm">
          <p className="font-semibold">{t('loginAvisoManutencaoTitulo')}</p>
          <p className="mt-1 text-muted">{t('loginAvisoManutencaoTexto')}</p>
        </aside>

        {!modo2FA ? (
          <form onSubmit={entrar} className="mt-8 space-y-5">
            <div>
              <label htmlFor="email" className="label">{t('loginEmail')}</label>
              <input id="email" type="email" value={email} onChange={(evento) => setEmail(evento.target.value)}
                required autoComplete="email" className="input" />
            </div>
            <div>
              <label htmlFor="senha" className="label">{t('loginSenha')}</label>
              <input id="senha" type="password" value={senha} onChange={(evento) => setSenha(evento.target.value)}
                required autoComplete="current-password" className="input" />
            </div>
            {erro && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{erro}</p>}
            <button type="submit" className="btn btn-primary w-full">{t('loginBotao')}</button>
          </form>
        ) : (
          <form onSubmit={verificarSegundoFator} className="mt-8 space-y-5">
            <div>
              <h2 className="text-base font-semibold">{t('login2faTitulo')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t('login2faSubtitulo')}</p>
            </div>
            <div>
              <label htmlFor="codigo2fa" className="label">{t('login2faCodigo')}</label>
              <input id="codigo2fa" className="input" value={codigo2FA}
                onChange={(evento) => setCodigo2FA(evento.target.value)} required autoComplete="one-time-code"
                inputMode="text" maxLength={29} />
            </div>
            {erro && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{erro}</p>}
            <button type="submit" className="btn btn-primary w-full">{t('login2faBotao')}</button>
            {!desafio2FA && (
              <p className="text-xs leading-relaxed text-muted">A confirmação do Google expira em cinco minutos. Reinicie o login caso o desafio expire.</p>
            )}
            <button type="button" className="link min-h-11" onClick={() => {
              setModo2FA(false); setCodigo2FA(''); setErro(''); setDesafio2FA('')
            }}>{t('login2faVoltar')}</button>
          </form>
        )}
        <div className="divider my-6" />
        <div className="space-y-3">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted">
            {t('googleOu')}
          </p>
          <BotaoGoogle />
          <p className="text-center text-xs leading-relaxed text-muted">
            {t('googleDemoAviso')}
          </p>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-muted">
          {t('loginAvisoLegal')}{' '}
          <Link href="/privacidade" className="link">
            {t('legalRodapePrivacidade')}
          </Link>
          {' · '}
          <Link href="/termos" className="link">
            {t('legalRodapeTermos')}
          </Link>
        </p>

        <div className="divider my-6" />
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link href="/" className="link inline-flex min-h-11 items-center">
            {t('voltarInicio')}
          </Link>
          <Link href="/planos" className="link inline-flex min-h-11 items-center">
            {t('planos')}
          </Link>
        </div>
      </section>
    </main>
  )
}

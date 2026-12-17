'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

import BotaoGitHub from '@/components/BotaoGitHub'
import BotaoGoogle from '@/components/BotaoGoogle'
import Icon from '@/components/Icon'
import MarcaLaudo from '@/components/MarcaLaudo'
import { useToast } from '@/components/ToastProvider'
import { useT } from '@/lib/i18n/useT'
import { executarOtimista } from '@/lib/ui/acao-otimista'

export default function FormularioLogin({
  destino = '/',
  erroInicial,
}: {
  destino?: string
  erroInicial?: string
}) {
  const router = useRouter()
  const t = useT()
  const { avisar } = useToast()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(erroInicial ? t('loginErroServidor') : '')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    setEnviando(true)
    avisar(t('carregando'), 'info')

    try {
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
          if (!resposta.ok) {
            const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
            throw new Error(corpo.erro ?? t('loginErroCredenciais'))
          }
        },
        desfazer: (erroAnterior) => setErro(erroAnterior),
        aoSucesso: () => {
          router.push(destino)
          router.refresh()
        },
        aoErro: (falha) => {
          const mensagem = falha instanceof Error ? falha.message : t('loginErroServidor')
          setErro(mensagem)
          avisar(mensagem, 'erro')
        },
      })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="auth-page auth-page-login">
      <section
        className="auth-brand-panel hidden overflow-hidden rounded-2xl p-10 lg:flex lg:flex-col lg:justify-between"
      >
        <div className="auth-brand-lockup" aria-hidden="true">
          <MarcaLaudo />
        </div>
        <div className="max-w-md">
          <p className="font-display text-3xl leading-tight tracking-tight">
            {t('homeTitulo')}
          </p>
          <p className="mt-4 text-sm leading-relaxed opacity-90">{t('homeSubtitulo')}</p>
        </div>
        <p className="text-xs opacity-70">{t('planosAviso')}</p>
      </section>

      <section className="card reveal auth-card p-6 sm:p-8">
        <h1>{t('loginTitulo')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t('loginSubtitulo')}</p>

        <aside role="status" className="card mt-4 p-4 text-sm">
          <p className="font-semibold">{t('loginAvisoManutencaoTitulo')}</p>
          <p className="mt-1 text-muted">{t('loginAvisoManutencaoTexto')}</p>
        </aside>

        <form onSubmit={entrar} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="label">
              {t('loginEmail')}
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(evento) => setEmail(evento.target.value)}
              required
              autoComplete="email"
              className="input"
              placeholder={t('loginEmailPlaceholder')}
              aria-invalid={Boolean(erro)}
              aria-describedby={erro ? 'login-erro' : undefined}
            />
          </div>

          <div>
            <div className="auth-field-heading">
              <label htmlFor="senha" className="label">
                {t('loginSenha')}
              </label>
              <Link href="/esqueci-senha" className="auth-inline-link">
                {t('esqueciTitulo')}
              </Link>
            </div>
            <div className="auth-password-control">
              <input
                id="senha"
                type={mostrarSenha ? 'text' : 'password'}
                value={senha}
                onChange={(evento) => setSenha(evento.target.value)}
                required
                autoComplete="current-password"
                className="input"
                placeholder={t('loginSenhaPlaceholder')}
                aria-invalid={Boolean(erro)}
                aria-describedby={erro ? 'login-erro' : undefined}
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setMostrarSenha((atual) => !atual)}
                aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={mostrarSenha}
              >
                <Icon name={mostrarSenha ? 'eye-off' : 'eye'} size={17} />
              </button>
            </div>
          </div>

          {erro && (
            <p id="login-erro" role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
              {erro}
            </p>
          )}

          <button type="submit" className="btn btn-primary w-full" disabled={enviando} aria-busy={enviando}>
            {enviando ? <><Icon name="loader-circle" size={16} className="auth-loading-icon" /> {t('carregando')}</> : t('loginBotao')}
          </button>
        </form>

        <p className="auth-register-cta">
          Ainda não tem uma conta?{' '}
          <Link href="/registro" className="auth-inline-link">Criar conta</Link>
        </p>

        <p className="auth-register-cta">
          Recebeu um código de convite?{' '}
          <Link href="/convite/codigo" className="auth-inline-link">Usar código</Link>
        </p>

        <p className="auth-access-note">O cadastro é gratuito e leva menos de um minuto.</p>

        <div className="divider my-6" />
        <div className="space-y-3">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted">
            {t('googleOu')}
          </p>
          <BotaoGoogle />
          <BotaoGitHub />
          <p className="text-center text-xs leading-relaxed text-muted">
            {t('googleDemoAviso')}
          </p>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-muted">
          {t('loginAvisoLegal')}{' '}
          <Link href="/documentos?doc=privacidade" className="link">
            {t('legalRodapePrivacidade')}
          </Link>
          {' · '}
          <Link href="/documentos?doc=termos" className="link">
            {t('legalRodapeTermos')}
          </Link>
        </p>

        <div className="divider my-6" />
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link href="/" className="link inline-flex min-h-11 items-center">
            {t('voltarInicio')}
          </Link>
          <Link
            href="/planos"
            prefetch={false}
            className="link inline-flex min-h-11 items-center"
          >
            {t('planos')}
          </Link>
        </div>
      </section>
    </main>
  )
}

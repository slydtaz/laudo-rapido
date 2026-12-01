'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'

import { useToast } from '@/components/ToastProvider'
import { useT } from '@/lib/i18n/useT'
import { executarOtimista } from '@/lib/ui/acao-otimista'

type Perfil = {
  nome: string
  email: string
  empresa: string
  verificado: boolean
  provedor: 'senha' | 'google'
  criadoEm: string
  doisFatoresAtivo: boolean
  codigosRecuperacaoRestantes: number
}

export default function PaginaConta() {
  const t = useT()
  const { avisar } = useToast()
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [nome, setNome] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [senhaAtual, setSenhaAtual] = useState('')
  const [senhaNova, setSenhaNova] = useState('')
  const [codigoConfig2FA, setCodigoConfig2FA] = useState('')
  const [codigoSenha2FA, setCodigoSenha2FA] = useState('')
  const [senhaConfig2FA, setSenhaConfig2FA] = useState('')
  const [codigoDesativar2FA, setCodigoDesativar2FA] = useState('')
  const [senhaDesativar2FA, setSenhaDesativar2FA] = useState('')
  const [segredoPendente2FA, setSegredoPendente2FA] = useState('')
  const [uriPendente2FA, setUriPendente2FA] = useState('')
  const [codigosRecuperacao, setCodigosRecuperacao] = useState<string[]>([])

  useEffect(() => {
    void (async () => {
      try {
        const resposta = await fetch('/api/v1/conta')
        if (!resposta.ok) {
          throw new Error(t('contaErro'))
        }
        const dados = (await resposta.json()) as Perfil
        setPerfil(dados)
        setNome(dados.nome)
        setEmpresa(dados.empresa)
      } catch {
        avisar(t('contaErro'), 'erro')
      } finally {
        setCarregando(false)
      }
    })()
  }, [avisar, t])

  async function salvarDados(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    await executarOtimista({
      aplicar: () => undefined,
      executar: async () => {
        const resposta = await fetch('/api/v1/conta', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome, empresa }),
        })
        if (!resposta.ok) {
          throw new Error(t('contaErro'))
        }
        const nomeSalvo = nome.trim()
        const empresaSalva = empresa.trim()
        setPerfil((anterior) =>
          anterior ? { ...anterior, nome: nomeSalvo, empresa: empresaSalva } : anterior,
        )
        avisar(t('contaSalvo'), 'info')
      },
      aoErro: () => avisar(t('contaErro'), 'erro'),
    })
  }

  async function alterarSenha(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    await executarOtimista({
      aplicar: () => undefined,
      executar: async () => {
        const resposta = await fetch('/api/v1/conta/senha', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senhaAtual: perfil?.provedor === 'senha' ? senhaAtual : null,
            senhaNova,
            codigo2fa: perfil?.doisFatoresAtivo ? codigoSenha2FA : undefined,
          }),
        })
        const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
        if (!resposta.ok) {
          throw new Error(corpo.erro ?? t('contaErro'))
        }
        setSenhaAtual('')
        setSenhaNova('')
        setCodigoSenha2FA('')
        // A conta passou a ter senha: o campo "atual" precisa aparecer já.
        setPerfil((anterior) => (anterior ? { ...anterior, provedor: 'senha' } : anterior))
        avisar(t('contaSalvo'), 'info')
      },
      aoErro: (falha) => avisar(falha instanceof Error ? falha.message : t('contaErro'), 'erro'),
    })
  }

  async function iniciarAutenticador() {
    try {
      const resposta = await fetch('/api/v1/conta/2fa/iniciar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senhaAtual: senhaConfig2FA }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string; segredo?: string; uri?: string }
      if (!resposta.ok || !corpo.segredo || !corpo.uri) throw new Error(corpo.erro ?? t('contaErro'))
      setSegredoPendente2FA(corpo.segredo)
      setUriPendente2FA(corpo.uri)
      setSenhaConfig2FA('')
    } catch (falha) {
      avisar(falha instanceof Error ? falha.message : t('contaErro'), 'erro')
    }
  }

  async function confirmarAutenticador(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    try {
      const resposta = await fetch('/api/v1/conta/2fa/confirmar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigoConfig2FA }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string; codigosRecuperacao?: string[] }
      if (!resposta.ok || !corpo.codigosRecuperacao) throw new Error(corpo.erro ?? t('contaErro'))
      setCodigosRecuperacao(corpo.codigosRecuperacao)
      setSegredoPendente2FA('')
      setUriPendente2FA('')
      setCodigoConfig2FA('')
      setPerfil((anterior) => anterior ? { ...anterior, doisFatoresAtivo: true, codigosRecuperacaoRestantes: corpo.codigosRecuperacao!.length } : anterior)
      avisar(t('conta2faAtivo'), 'info')
    } catch (falha) {
      avisar(falha instanceof Error ? falha.message : t('contaErro'), 'erro')
    }
  }

  async function desativarAutenticador(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    try {
      const resposta = await fetch('/api/v1/conta/2fa/desativar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigoDesativar2FA, senhaAtual: perfil?.provedor === 'senha' ? senhaDesativar2FA : undefined }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? t('contaErro'))
      setCodigoDesativar2FA('')
      setSenhaDesativar2FA('')
      setCodigosRecuperacao([])
      setPerfil((anterior) => anterior ? { ...anterior, doisFatoresAtivo: false, codigosRecuperacaoRestantes: 0 } : anterior)
      avisar(t('conta2faInativo'), 'info')
    } catch (falha) {
      avisar(falha instanceof Error ? falha.message : t('contaErro'), 'erro')
    }
  }

  async function copiarConteudo(texto: string) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(texto)
      avisar(t('conta2faCopiado'), 'info')
    } catch {
      avisar(t('contaErro'), 'erro')
    }
  }

  function baixarCodigosRecuperacao() {
    if (codigosRecuperacao.length === 0) return
    const conteudo = ['LaudoRápido', '', ...codigosRecuperacao, ''].join('\n')
    const arquivo = new Blob([conteudo], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(arquivo)
    const link = document.createElement('a')
    link.href = url
    link.download = 'laudorapido-codigos-recuperacao.txt'
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="eyebrow">{t('appNome')}</p>
          <h1>{t('contaTitulo')}</h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">{t('contaSubtitulo')}</p>
        </div>
        <Link href="/configuracoes" className="btn btn-ghost">
          {t('configuracoes')}
        </Link>
      </header>

      {carregando && (
        <p role="status" className="card p-6 text-sm text-muted">
          {t('carregando')}
        </p>
      )}

      {perfil && (
        <>
          <section className="card reveal space-y-3 p-5 sm:p-8" aria-label={t('contaTitulo')}>
            <p className="text-sm font-semibold">{perfil.nome}</p>
            <p className="text-sm text-muted">{perfil.email}</p>
            <p className="text-sm text-muted">{perfil.empresa}</p>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-strong">
              {perfil.verificado ? t('contaVerificado') : t('contaNaoVerificado')}
            </p>
            <p className="text-xs text-muted">
              {perfil.provedor === 'senha' ? t('contaProvedorSenha') : t('contaProvedorGoogle')}
            </p>
            <p className="text-xs text-muted">
              {t('contaCriado', {
                data: new Date(perfil.criadoEm).toLocaleDateString(),
              })}
            </p>
          </section>

          <form onSubmit={salvarDados} className="card reveal space-y-5 p-5 sm:p-8">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-brand-strong">
              {t('contaTitulo')}
            </h2>
            <div>
              <label htmlFor="nome" className="label">
                {t('contaNome')}
              </label>
              <input
                id="nome"
                className="input"
                value={nome}
                onChange={(evento) => setNome(evento.target.value)}
                required
                autoComplete="name"
              />
            </div>
            <div>
              <label htmlFor="empresa" className="label">
                {t('contaEmpresa')}
              </label>
              <input
                id="empresa"
                className="input"
                value={empresa}
                onChange={(evento) => setEmpresa(evento.target.value)}
                required
                autoComplete="organization"
              />
            </div>
            <button type="submit" className="btn btn-primary min-h-11">
              {t('contaBotaoSalvar')}
            </button>
          </form>

          <form onSubmit={alterarSenha} className="card reveal space-y-5 p-5 sm:p-8">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-brand-strong">
              {t('contaBotaoSenha')}
            </h2>
            {perfil.provedor === 'senha' && (
              <div>
                <label htmlFor="senhaAtual" className="label">
                  {t('contaSenhaAtual')}
                </label>
                <input
                  id="senhaAtual"
                  className="input"
                  type="password"
                  value={senhaAtual}
                  onChange={(evento) => setSenhaAtual(evento.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
            )}
            <div>
              <label htmlFor="senhaNova" className="label">
                {t('contaSenhaNova')}
              </label>
              <input
                id="senhaNova"
                className="input"
                type="password"
                value={senhaNova}
                onChange={(evento) => setSenhaNova(evento.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>
            {perfil.doisFatoresAtivo && (
              <div>
                <label htmlFor="codigoSenha2FA" className="label">{t('login2faCodigo')}</label>
                <input id="codigoSenha2FA" className="input" value={codigoSenha2FA}
                  onChange={(evento) => setCodigoSenha2FA(evento.target.value)} required maxLength={29}
                  autoComplete="one-time-code" />
              </div>
            )}
            <button type="submit" className="btn btn-soft min-h-11">
              {t('contaBotaoSenha')}
            </button>
          </form>
        </>
      )}

      {perfil && (
        <section className="card reveal space-y-6 p-5 sm:p-8" aria-labelledby="conta-2fa-heading">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid size-12 flex-none place-items-center rounded-2xl bg-brand-soft text-brand-strong" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="eyebrow">{t('appNome')}</p>
                <h2 id="conta-2fa-heading" className="mt-1 text-lg font-semibold">{t('conta2faTitulo')}</h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">{t('conta2faDescricao')}</p>
              </div>
            </div>
            <span
              role="status"
              className={'inline-flex min-h-8 items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ' +
                (perfil.doisFatoresAtivo ? 'bg-success-soft text-success' : 'bg-surface-2 text-muted')}
            >
              <span className={'size-2 rounded-full ' + (perfil.doisFatoresAtivo ? 'bg-success' : 'bg-muted')} />
              {perfil.doisFatoresAtivo ? t('conta2faAtivo') : t('conta2faInativo')}
            </span>
          </header>

          {!perfil.doisFatoresAtivo && perfil.provedor === 'senha' && !segredoPendente2FA && (
            <section className="rounded-2xl border border-line p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3">
                <span className="grid size-8 flex-none place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">1</span>
                <div>
                  <p className="eyebrow">{t('conta2faEtapa', { n: '1' })}</p>
                  <h3 className="mt-1 text-sm font-semibold">{t('conta2faIniciar')}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{t('conta2faPrimeiroPasso')}</p>
                </div>
              </div>
              <div className="max-w-md space-y-3">
                <label htmlFor="senhaConfig2FA" className="label">{t('conta2faSenhaAtual')}</label>
                <input
                  id="senhaConfig2FA"
                  type="password"
                  autoComplete="current-password"
                  className="input"
                  value={senhaConfig2FA}
                  onChange={(evento) => setSenhaConfig2FA(evento.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn btn-primary min-h-11 w-full sm:w-auto"
                  disabled={!senhaConfig2FA.trim()}
                  onClick={() => void iniciarAutenticador()}
                >
                  {t('conta2faIniciar')}
                </button>
              </div>
            </section>
          )}

          {!perfil.doisFatoresAtivo && perfil.provedor === 'google' && !segredoPendente2FA && (
            <div role="note" className="flex items-start gap-3 rounded-xl border border-line bg-surface-2 p-4">
              <span className="mt-0.5 text-brand-strong" aria-hidden="true">i</span>
              <p className="text-sm leading-relaxed text-muted">{t('conta2faSenhaNecessaria')}</p>
            </div>
          )}

          {segredoPendente2FA && (
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="mb-4 flex items-start gap-3">
                  <span className="grid size-8 flex-none place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">2</span>
                  <div>
                    <p className="eyebrow">{t('conta2faEtapa', { n: '2' })}</p>
                    <h3 className="mt-1 text-sm font-semibold">{t('conta2faSegredo')}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{t('conta2faSegundoPasso')}</p>
                  </div>
                </div>
                <a
                  href={uriPendente2FA}
                  className="btn btn-soft min-h-11 w-full"
                  rel="noreferrer"
                >
                  {t('conta2faAbrirAplicativo')}
                </a>
                <div className="mt-4 space-y-2">
                  <label className="label" htmlFor="segredoPendente2FA">{t('conta2faSegredo')}</label>
                  <div className="flex flex-wrap items-stretch gap-2">
                    <code id="segredoPendente2FA" className="min-w-0 flex-1 break-all rounded-xl bg-surface-2 p-3 text-sm font-semibold tracking-wide">
                      {segredoPendente2FA}
                    </code>
                    <button
                      type="button"
                      className="btn btn-ghost min-h-11"
                      onClick={() => void copiarConteudo(segredoPendente2FA)}
                    >
                      {t('conta2faCopiarChave')}
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed text-muted">{t('conta2faSegredoAviso')}</p>
                </div>
              </section>

              <form onSubmit={confirmarAutenticador} className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="mb-4 flex items-start gap-3">
                  <span className="grid size-8 flex-none place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">3</span>
                  <div>
                    <p className="eyebrow">{t('conta2faEtapa', { n: '3' })}</p>
                    <h3 className="mt-1 text-sm font-semibold">{t('conta2faConfirmar')}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{t('conta2faTerceiroPasso')}</p>
                  </div>
                </div>
                <label htmlFor="codigoConfig2FA" className="label">{t('login2faCodigo')}</label>
                <input
                  id="codigoConfig2FA"
                  className="input mt-2 text-center font-mono text-xl tracking-[0.35em]"
                  value={codigoConfig2FA}
                  onChange={(evento) => setCodigoConfig2FA(evento.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                />
                <button
                  type="submit"
                  className="btn btn-primary mt-4 min-h-11 w-full"
                  disabled={!/^\d{6}$/.test(codigoConfig2FA)}
                >
                  {t('conta2faConfirmar')}
                </button>
              </form>
            </div>
          )}

          {codigosRecuperacao.length > 0 && (
            <section role="status" aria-live="polite" className="space-y-4 rounded-2xl border border-accent/40 bg-accent-soft p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-9 flex-none place-items-center rounded-xl bg-accent/10 text-accent" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3 2.8 19h18.4L12 3Z" />
                    <path d="M12 9v4m0 3h.01" />
                  </svg>
                </span>
                <div>
                  <h3 className="text-sm font-semibold">{t('conta2faRecuperacao')}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{t('conta2faArmazenarSeguro')}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {codigosRecuperacao.map((codigo) => (
                  <code key={codigo} className="rounded-lg border border-line bg-surface px-3 py-2.5 text-center font-mono text-sm font-semibold tracking-wide">
                    {codigo}
                  </code>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary min-h-11" onClick={baixarCodigosRecuperacao}>
                  {t('conta2faBaixarCodigos')}
                </button>
                <button type="button" className="btn btn-soft min-h-11" onClick={() => void copiarConteudo(codigosRecuperacao.join('\n'))}>
                  {t('conta2faCopiar')}
                </button>
                <button type="button" className="btn btn-ghost min-h-11" onClick={() => setCodigosRecuperacao([])}>
                  {t('conta2faSalveiCodigos')}
                </button>
              </div>
            </section>
          )}

          {perfil.doisFatoresAtivo && (
            <>
              <div className="rounded-xl bg-surface-2 p-4">
                <p className="text-sm font-semibold">{t('conta2faRestantes', { n: String(perfil.codigosRecuperacaoRestantes) })}</p>
              </div>
              <section className="rounded-2xl border border-danger/30 p-4 sm:p-5">
                <h3 className="text-sm font-semibold">{t('conta2faDesativar')}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{t('conta2faDesativarAviso')}</p>
                <form onSubmit={desativarAutenticador} className="mt-4 space-y-3">
                  {perfil.provedor === 'senha' && (
                    <div>
                      <label htmlFor="senhaDesativar2FA" className="label">{t('conta2faSenhaAtual')}</label>
                      <input
                        id="senhaDesativar2FA"
                        className="input mt-2"
                        type="password"
                        autoComplete="current-password"
                        value={senhaDesativar2FA}
                        onChange={(evento) => setSenhaDesativar2FA(evento.target.value)}
                        required
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="codigoDesativar2FA" className="label">{t('conta2faDesativarCodigo')}</label>
                    <input
                      id="codigoDesativar2FA"
                      className="input mt-2"
                      value={codigoDesativar2FA}
                      onChange={(evento) => setCodigoDesativar2FA(evento.target.value.toUpperCase())}
                      required
                      maxLength={29}
                      autoComplete="one-time-code"
                      spellCheck={false}
                      autoCapitalize="characters"
                    />
                  </div>
                  <button type="submit" className="btn btn-danger min-h-11">
                    {t('conta2faDesativar')}
                  </button>
                </form>
              </section>
            </>
          )}
        </section>
      )}

      <section className="card reveal space-y-3 p-5 sm:p-8">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-brand-strong">
          {t('contaPrivacidadeTitulo')}
        </h2>
        <p className="text-sm leading-relaxed text-muted">
          {t('contaPrivacidadeTexto')}{' '}
          <Link href="/privacidade" className="link">
            {t('legalRodapePrivacidade')}
          </Link>
        </p>
      </section>
    </main>
  )
}

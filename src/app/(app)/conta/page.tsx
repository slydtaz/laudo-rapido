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
        <section className="card reveal space-y-4 p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-brand-strong">{t('conta2faTitulo')}</h2>
            <span className="text-xs font-semibold">{perfil.doisFatoresAtivo ? t('conta2faAtivo') : t('conta2faInativo')}</span>
          </div>
          <p className="text-sm leading-relaxed text-muted">{t('conta2faDescricao')}</p>

          {!perfil.doisFatoresAtivo && perfil.provedor === 'senha' && !segredoPendente2FA && (
            <div className="space-y-3">
              <label htmlFor="senhaConfig2FA" className="label">{t('conta2faSenhaAtual')}</label>
              <input id="senhaConfig2FA" type="password" autoComplete="current-password" className="input"
                value={senhaConfig2FA} onChange={(evento) => setSenhaConfig2FA(evento.target.value)} />
              <button type="button" className="btn btn-primary min-h-11" disabled={!senhaConfig2FA}
                onClick={() => void iniciarAutenticador()}>{t('conta2faIniciar')}</button>
            </div>
          )}

          {!perfil.doisFatoresAtivo && perfil.provedor === 'google' && !segredoPendente2FA && (
            <p className="text-sm text-muted">{t('conta2faSenhaNecessaria')}</p>
          )}

          {segredoPendente2FA && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-muted">{t('conta2faSegredo')}</p>
              <code className="block select-all break-all rounded-xl bg-surface-2 p-4 text-sm">{segredoPendente2FA}</code>
              <button type="button" className="btn btn-soft min-h-11" onClick={() => {
                void navigator.clipboard?.writeText(segredoPendente2FA).then(() => avisar(t('conta2faCopiado'), 'info')).catch(() => avisar(t('contaErro'), 'erro'))
              }}>{t('conta2faCopiar')}</button>
              <p className="break-all text-xs leading-relaxed text-muted">{uriPendente2FA}</p>
              <form onSubmit={confirmarAutenticador} className="space-y-3">
                <label htmlFor="codigoConfig2FA" className="label">{t('login2faCodigo')}</label>
                <input id="codigoConfig2FA" className="input" value={codigoConfig2FA}
                  onChange={(evento) => setCodigoConfig2FA(evento.target.value)} required inputMode="numeric"
                  autoComplete="one-time-code" maxLength={6} />
                <button type="submit" className="btn btn-primary min-h-11">{t('conta2faConfirmar')}</button>
              </form>
            </div>
          )}

          {codigosRecuperacao.length > 0 && (
            <div className="space-y-3 rounded-xl border border-line p-4">
              <p className="text-sm font-semibold">{t('conta2faRecuperacao')}</p>
              <div className="grid grid-cols-2 gap-2">
                {codigosRecuperacao.map((codigo) => <code key={codigo} className="rounded-lg bg-surface-2 p-2 text-center text-sm">{codigo}</code>)}
              </div>
              <button type="button" className="btn btn-soft min-h-11" onClick={() => {
                void navigator.clipboard?.writeText(codigosRecuperacao.join('\n')).then(() => avisar(t('conta2faCopiado'), 'info')).catch(() => avisar(t('contaErro'), 'erro'))
              }}>{t('conta2faCopiar')}</button>
            </div>
          )}

          {perfil.doisFatoresAtivo && (
            <>
              <p className="text-xs text-muted">{t('conta2faRestantes', { n: String(perfil.codigosRecuperacaoRestantes) })}</p>
              <form onSubmit={desativarAutenticador} className="space-y-3">
                {perfil.provedor === 'senha' && (
                  <div>
                    <label htmlFor="senhaDesativar2FA" className="label">{t('conta2faSenhaAtual')}</label>
                    <input id="senhaDesativar2FA" className="input" type="password" autoComplete="current-password"
                      value={senhaDesativar2FA} onChange={(evento) => setSenhaDesativar2FA(evento.target.value)} required />
                  </div>
                )}
                <label htmlFor="codigoDesativar2FA" className="label">{t('conta2faDesativarCodigo')}</label>
                <input id="codigoDesativar2FA" className="input" value={codigoDesativar2FA}
                  onChange={(evento) => setCodigoDesativar2FA(evento.target.value)} required maxLength={29} />
                <button type="submit" className="btn btn-soft min-h-11">{t('conta2faDesativar')}</button>
              </form>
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

'use client'

import Link from 'next/link'
import Icon from '@/components/Icon'
import Skeleton from '@/components/Skeleton'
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
  const [confirmarSenha, setConfirmarSenha] = useState('')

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
    if (senhaNova !== confirmarSenha) {
      avisar(t('contaSenhaDiferente'), 'erro')
      return
    }
    await executarOtimista({
      aplicar: () => undefined,
      executar: async () => {
        const resposta = await fetch('/api/v1/conta/senha', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senhaAtual: perfil?.provedor === 'senha' ? senhaAtual : null,
            senhaNova,
          }),
        })
        const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
        if (!resposta.ok) {
          throw new Error(corpo.erro ?? t('contaErro'))
        }
        setSenhaAtual('')
        setSenhaNova('')
        setConfirmarSenha('')
        // A conta passou a ter senha: o campo "atual" precisa aparecer já.
        setPerfil((anterior) => (anterior ? { ...anterior, provedor: 'senha' } : anterior))
        avisar(t('contaSalvo'), 'info')
      },
      aoErro: (falha) => avisar(falha instanceof Error ? falha.message : t('contaErro'), 'erro'),
    })
  }

  return (
    <main className="account-page">
      <header className="account-page-heading">
        <div>
          <p className="eyebrow">{t('appNome')}</p>
          <h1>{t('contaTitulo')}</h1>
          <p>{t('contaSubtitulo')}</p>
        </div>
      </header>

      {carregando && (
        <div className="account-layout account-loading-layout" role="status" aria-busy="true" aria-label={t('carregando')}>
          <div className="account-loading-column">
            <div className="account-loading-card is-profile"><Skeleton linhas={2} bloco={false} /></div>
            <div className="account-loading-card"><Skeleton linhas={3} bloco={false} /></div>
            <div className="account-loading-card"><Skeleton linhas={3} bloco={false} /></div>
          </div>
          <aside className="account-loading-column">
            <div className="account-loading-card is-side"><Skeleton linhas={4} bloco={false} /></div>
          </aside>
        </div>
      )}

      {perfil && (
        <div className="account-layout reveal">
          <div className="account-main-column">
            <section className="account-profile-card">
              <div className="account-profile-avatar" aria-hidden="true">
                {perfil.nome.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0]).join('').toLocaleUpperCase() || 'LR'}
              </div>
              <div className="account-profile-main">
                <p className="account-kicker">{t('contaTitulo')}</p>
                <h2>{perfil.nome}</h2>
                <p>{perfil.email}</p>
                <div className="account-status-row">
                  <span className={perfil.verificado ? 'account-status is-verified' : 'account-status is-unverified'}>
                    <i aria-hidden="true" />
                    {perfil.verificado ? t('contaEmailStatusOk') : t('contaEmailStatusPendente')}
                  </span>
                  <span className="account-provider-label">
                    {perfil.provedor === 'senha' ? t('contaProvedorSenha') : t('contaProvedorGoogle')}
                  </span>
                </div>
              </div>
            </section>

            <form onSubmit={salvarDados} className="account-form-card">
              <div className="account-card-heading">
                <div>
                  <h2>{t('contaInformacoesTitulo')}</h2>
                </div>
              </div>
              <div className="account-form-grid">
                <div>
                  <label htmlFor="nome" className="label">{t('contaNome')}</label>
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
                  <label htmlFor="empresa" className="label">{t('contaEmpresa')}</label>
                  <input
                    id="empresa"
                    className="input"
                    value={empresa}
                    onChange={(evento) => setEmpresa(evento.target.value)}
                    required
                    autoComplete="organization"
                  />
                </div>
                <div className="account-field-full">
                  <label htmlFor="email-conta" className="label">{t('loginEmail')}</label>
                  <input
                    id="email-conta"
                    className="input"
                    value={perfil.email}
                    disabled
                    readOnly
                    autoComplete="email"
                  />
                  <p className="account-field-hint">{t('contaEmailSomenteLeitura')}</p>
                </div>
              </div>
              <div className="account-form-footer">
                <button type="submit" className="btn btn-primary account-save-button">
                  {t('contaBotaoSalvar')}
                </button>
              </div>
            </form>

            <form onSubmit={alterarSenha} className="account-form-card">
              <div className="account-card-heading">
                <div>
                  <h2>{t('contaBotaoSenha')}</h2>
                </div>
              </div>
              <div className="account-form-grid">
                {perfil.provedor === 'senha' && (
                  <div className="account-field-full">
                    <label htmlFor="senhaAtual" className="label">{t('contaSenhaAtual')}</label>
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
                  <label htmlFor="senhaNova" className="label">{t('contaSenhaNova')}</label>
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
                <div>
                  <label htmlFor="confirmarSenha" className="label">{t('contaConfirmarSenha')}</label>
                  <input
                    id="confirmarSenha"
                    className="input"
                    type="password"
                    value={confirmarSenha}
                    onChange={(evento) => setConfirmarSenha(evento.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </div>
              </div>
              <div className="account-form-footer">
                <p>{t('contaSenhaNovaDica')}</p>
                <button type="submit" className="btn btn-soft account-save-button">
                  {t('contaBotaoSenha')}
                </button>
              </div>
            </form>
          </div>

          <aside className="account-side-column">
            <section className="account-side-card">
              <div className="account-side-heading">
                <span className="account-side-icon" aria-hidden="true">
                  <Icon name="lock-keyhole" size={18} />
                </span>
                <div>
                  <h2>{t('contaMetodoAcesso')}</h2>
                  <p>{perfil.provedor === 'senha' ? t('contaProvedorSenha') : t('contaProvedorGoogle')}</p>
                </div>
              </div>
              <div className="account-side-status">
                <div>
                  <strong>{t('contaEmailStatusLabel')}</strong>
                  <small>{t('contaEmailStatusDica')}</small>
                </div>
                <span className={perfil.verificado ? 'account-status-pill is-verified' : 'account-status-pill is-unverified'}>
                  {perfil.verificado ? t('contaVerificado') : t('contaNaoVerificado')}
                </span>
              </div>
              <div className="account-info-row">
                <span>{t('contaCriado', { data: '' }).replace(/[:\s]+$/, '')}</span>
                <strong>{new Date(perfil.criadoEm).toLocaleDateString()}</strong>
              </div>
              <div className="account-info-row">
                <span>{t('contaEmpresaVinculada')}</span>
                <strong>{perfil.empresa}</strong>
              </div>
            </section>
          </aside>
        </div>
      )}
      <section className="account-management-links" aria-label="Organização">
        <h2>Organização</h2>
        <div className="account-management-grid">
          <Link href="/conta/equipe" className="account-management-link"><span className="product-card-icon"><Icon name="users" size={18}/></span><span><strong>Equipe e workspace</strong><small>Membros, papéis e convites da organização</small></span></Link>
        </div>
      </section>
      <section className="account-management-links" aria-label="Segurança e privacidade">
        <h2>Segurança e privacidade</h2>
        <div className="account-management-grid">
          <Link href="/conta/seguranca" className="account-management-link"><span className="product-card-icon"><Icon name="shield-check" size={18}/></span><span><strong>Segurança da conta</strong><small>Verificação em duas etapas, sessões e recuperação</small></span></Link>
          <Link href="/conta/excluir" className="account-management-link"><span className="product-card-icon"><Icon name="lock-keyhole" size={18}/></span><span><strong>Excluir conta</strong><small>Entenda o processo e os dados envolvidos</small></span></Link>
        </div>
      </section>
      <section className="account-privacy-card" aria-labelledby="account-privacy-heading">
        <h2 id="account-privacy-heading">Privacidade e seus dados</h2>
        <p>{t('contaPrivacidadeTexto')}</p>
      </section>
    </main>
  )
}

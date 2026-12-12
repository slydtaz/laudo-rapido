'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, type FormEvent } from 'react'

import Icon from '@/components/Icon'
import { useToast } from '@/components/ToastProvider'
import { PAPEL_ROTULO } from '@/components/organizacao/OrganizacaoShell'

type Organizacao = {
  id: string
  nome: string
  logoUrl: string | null
  emailAlertas: string | null
  papel: 'proprietario' | 'admin' | 'colaborador' | 'leitor'
  ativo: boolean
}

function iniciais(nome: string): string {
  return (
    nome
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0]?.toLocaleUpperCase('pt-BR') ?? '')
      .join('') || 'LR'
  )
}

export default function OrganizacoesCentral() {
  const { avisar } = useToast()
  const [organizacoes, setOrganizacoes] = useState<Organizacao[]>([])
  const [carregando, setCarregando] = useState(true)
  const [falhou, setFalhou] = useState(false)
  const [criando, setCriando] = useState(false)
  const [trocando, setTrocando] = useState<string | null>(null)
  const [formAberto, setFormAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [emailAlertas, setEmailAlertas] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true)
    setFalhou(false)
    try {
      const resposta = await fetch('/api/v1/organizacoes')
      if (!resposta.ok) throw new Error('organizações indisponíveis')
      const corpo = (await resposta.json()) as { organizacoes?: Organizacao[] }
      setOrganizacoes(Array.isArray(corpo.organizacoes) ? corpo.organizacoes : [])
    } catch {
      setFalhou(true)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function criarOrganizacao(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (criando || !nome.trim()) return
    setCriando(true)
    try {
      const resposta = await fetch('/api/v1/organizacoes', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          nome: nome.trim(),
          emailAlertas: emailAlertas.trim() || null,
        }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível criar a organização.')
      window.location.href = '/organizacao'
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível criar a organização.', 'erro')
    } finally {
      setCriando(false)
    }
  }

  async function ativarOrganizacao(id: string) {
    if (trocando) return
    setTrocando(id)
    try {
      const resposta = await fetch(`/api/v1/organizacoes/${id}/ativar`, { method: 'POST' })
      if (!resposta.ok) throw new Error('Não foi possível trocar de organização.')
      window.location.href = '/organizacao'
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível trocar de organização.', 'erro')
      setTrocando(null)
    }
  }

  const ativa = organizacoes.find((organizacao) => organizacao.ativo)
  const outras = organizacoes.filter((organizacao) => !organizacao.ativo)
  const comAlertas = organizacoes.filter((organizacao) => organizacao.emailAlertas).length

  return (
    <main className="product-page org-central">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Conta e organizações</p>
          <h1>Organizações</h1>
          <p>
            Sua conta pode participar de várias organizações ao mesmo tempo. A organização ativa
            define quais laudos, pastas e pessoas você vê e edita.
          </p>
        </div>
        <div className="product-actions">
          <Link href="/organizacao" className="product-button">
            <Icon name="arrow-right" size={16} /> Voltar à organização
          </Link>
          <button
            type="button"
            className="product-button product-button-primary"
            onClick={() => setFormAberto((valor) => !valor)}
          >
            <Icon name="plus" size={16} /> Criar organização
          </button>
        </div>
      </header>

      {formAberto && (
        <form onSubmit={(evento) => void criarOrganizacao(evento)} className="product-card org-central-form">
          <div className="product-section-heading">
            <div>
              <h2>Nova organização</h2>
              <p>Você entra como proprietário. Pode trocar de contexto quando quiser.</p>
            </div>
            <button type="button" className="product-button" onClick={() => setFormAberto(false)}>
              Cancelar
            </button>
          </div>
          <div className="org-form-grade">
            <label className="org-campo">
              <span>Nome da organização</span>
              <input
                value={nome}
                onChange={(evento) => setNome(evento.target.value)}
                maxLength={120}
                required
                autoFocus
              />
            </label>
            <label className="org-campo">
              <span>E-mail para alertas de laudos</span>
              <input
                type="email"
                value={emailAlertas}
                onChange={(evento) => setEmailAlertas(evento.target.value)}
                maxLength={254}
                placeholder="alertas@empresa.com"
              />
              <small>Recebe avisos de laudos e outras novidades. Pode ficar em branco.</small>
            </label>
          </div>
          <div className="product-actions" style={{ marginTop: 14 }}>
            <button type="submit" className="product-button product-button-primary" disabled={criando || !nome.trim()}>
              {criando ? 'Criando…' : 'Criar e entrar'}
            </button>
          </div>
        </form>
      )}

      {carregando ? (
        <section className="org-skeleton" role="status" aria-busy="true" aria-label="Carregando organizações">
          <div className="skeleton org-skeleton-linha" />
          <div className="skeleton org-skeleton-bloco" />
        </section>
      ) : falhou ? (
        <section className="product-card" role="alert">
          <div className="product-section-heading">
            <div>
              <h2>Não foi possível carregar suas organizações</h2>
              <p>Os dados continuam no servidor. Tente novamente.</p>
            </div>
            <button type="button" className="product-button" onClick={() => void carregar()}>
              Tentar novamente
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="product-stats" aria-label="Resumo das organizações">
            <div className="product-stat">
              <strong>{String(organizacoes.length).padStart(2, '0')}</strong>
              <span>Organizações</span>
            </div>
            <div className="product-stat">
              <strong>{ativa ? '01' : '00'}</strong>
              <span>Ativa</span>
            </div>
            <div className="product-stat">
              <strong>{String(comAlertas).padStart(2, '0')}</strong>
              <span>Com e-mail de alertas</span>
            </div>
          </section>

          {ativa && (
            <section className="product-card org-central-ativa">
              <div className="org-central-identidade">
                <span className="org-avatar" aria-hidden="true">
                  {ativa.logoUrl ? <img src={ativa.logoUrl} alt="" /> : iniciais(ativa.nome)}
                </span>
                <div>
                  <p className="product-eyebrow">Organização ativa</p>
                  <h2>{ativa.nome}</h2>
                  <p>
                    Você é <strong>{PAPEL_ROTULO[ativa.papel]}</strong>
                    {ativa.emailAlertas ? ` · alertas em ${ativa.emailAlertas}` : ' · sem e-mail de alertas'}
                  </p>
                </div>
                <span className="product-status">Atual</span>
              </div>
              <div className="org-central-acoes">
                <Link href="/organizacao" className="product-button product-button-primary">
                  <Icon name="layout-dashboard" size={16} /> Abrir visão geral
                </Link>
                <Link href="/organizacao/pessoas" className="product-button">
                  <Icon name="users" size={16} /> Pessoas
                </Link>
                <Link href="/organizacao/convites" className="product-button">
                  <Icon name="user-plus" size={16} /> Convites
                </Link>
                <Link href="/organizacao/configuracoes" className="product-button">
                  <Icon name="sliders-horizontal" size={16} /> Ajustes
                </Link>
              </div>
            </section>
          )}

          <div className="org-config-grade">
            <section className="product-card">
              <div className="product-section-heading">
                <div>
                  <h2>Outras participações</h2>
                  <p>Abra outra organização; o contexto é isolado por vínculo.</p>
                </div>
                <span className="product-status product-status-muted">{outras.length}</span>
              </div>
              {outras.length === 0 ? (
                <div className="org-vazio org-vazio-compacto">
                  <span className="org-vazio-icone"><Icon name="layers-3" size={20} /></span>
                  <strong>Uma organização ativa</strong>
                  <p>Crie outra organização para separar times, clientes ou operações.</p>
                </div>
              ) : (
                <div className="org-central-lista">
                  {outras.map((organizacao) => (
                    <button
                      key={organizacao.id}
                      type="button"
                      className="org-central-item"
                      disabled={trocando !== null}
                      onClick={() => void ativarOrganizacao(organizacao.id)}
                    >
                      <span className="org-avatar org-avatar-pequeno" aria-hidden="true">
                        {organizacao.logoUrl ? <img src={organizacao.logoUrl} alt="" /> : iniciais(organizacao.nome)}
                      </span>
                      <span className="org-central-item-copy">
                        <strong>{organizacao.nome}</strong>
                        <small>{PAPEL_ROTULO[organizacao.papel]}{organizacao.emailAlertas ? ` · ${organizacao.emailAlertas}` : ''}</small>
                      </span>
                      <span className="product-button">
                        {trocando === organizacao.id ? 'Abrindo…' : 'Abrir'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="product-card">
              <div className="product-section-heading">
                <div>
                  <h2>Como o contexto funciona</h2>
                  <p>O que muda quando você troca de organização.</p>
                </div>
              </div>
              <ol className="org-passos">
                <li>
                  <span className="org-passo-numero">1</span>
                  <span>
                    <strong>Um vínculo por organização</strong>
                    <small>O papel e o status valem apenas naquele espaço, não na sua conta inteira.</small>
                  </span>
                </li>
                <li>
                  <span className="org-passo-numero">2</span>
                  <span>
                    <strong>Dados isolados</strong>
                    <small>Laudos, pastas e pessoas são filtrados pelo tenant da sessão ativa.</small>
                  </span>
                </li>
                <li>
                  <span className="org-passo-numero">3</span>
                  <span>
                    <strong>Troca explícita</strong>
                    <small>A troca recarrega a página e atualiza o seletor da sidebar e do cabeçalho.</small>
                  </span>
                </li>
              </ol>
            </section>
          </div>
        </>
      )}

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="shield-check" size={17} /></span>
        <div>
          <strong>Troca de contexto é validada no servidor</strong>
          <p>
            O servidor confere o vínculo ativo antes de liberar laudos, pastas e pessoas. A sessão
            guarda a organização ativa; nenhum dado de outro tenant é misturado.
          </p>
        </div>
      </aside>
    </main>
  )
}

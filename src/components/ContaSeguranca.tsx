'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon from '@/components/Icon'

type SecurityScreen = 'overview' | 'email' | 'devices'

type Perfil = {
  nome: string
  email: string
  verificado: boolean
  provedor: 'senha' | 'google'
  criadoEm: string
}

type SessaoConta = {
  id: string
  atual: boolean
  organizacaoAtual: boolean
  criadoEm: string | null
  expiraEm: string
}

const NAV = [
  { href: '/conta/seguranca', label: 'Visão geral', screen: 'overview' },
  { href: '/conta/seguranca/email', label: 'E-mail', screen: 'email' },
  { href: '/conta/seguranca/dispositivos', label: 'Dispositivos', screen: 'devices' },
] as const

const COPY: Record<SecurityScreen, [string, string]> = {
  overview: ['Segurança da conta', 'Acompanhe e-mail, senha e sessões ativas da sua conta.'],
  email: ['E-mail da conta', 'Confirme se o e-mail está verificado e reenvie o código quando precisar.'],
  devices: ['Dispositivos e sessões', 'Veja as sessões ativas da sua conta e encerre as que não reconhece.'],
}

function formatarDataHora(iso: string | null): string {
  if (!iso) return 'Data não informada'
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return 'Data não informada'
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function Header({ title, description }: { title: string; description: string }) {
  return (
    <header className="account-flow-heading">
      <div className="account-flow-heading-copy">
        <p className="account-flow-eyebrow">Minha conta / Segurança</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <Link href="/conta" className="product-button account-flow-back">
        <Icon name="arrow-right" size={15} /> Voltar à conta
      </Link>
    </header>
  )
}

export default function ContaSeguranca({ screen }: { screen: SecurityScreen }) {
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [sessoes, setSessoes] = useState<SessaoConta[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      const [respostaPerfil, respostaSessoes] = await Promise.all([
        fetch('/api/v1/conta', { cache: 'no-store' }),
        screen === 'overview' || screen === 'devices'
          ? fetch('/api/v1/conta/sessoes', { cache: 'no-store' })
          : Promise.resolve(null),
      ])
      if (!respostaPerfil.ok) throw new Error('Não foi possível carregar a conta.')
      setPerfil((await respostaPerfil.json()) as Perfil)
      if (respostaSessoes) {
        if (!respostaSessoes.ok) throw new Error('Não foi possível carregar as sessões.')
        const corpo = (await respostaSessoes.json()) as { sessoes?: SessaoConta[] }
        setSessoes(Array.isArray(corpo.sessoes) ? corpo.sessoes : [])
      }
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar os dados.')
    } finally {
      setCarregando(false)
    }
  }, [screen])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function reenviarVerificacao() {
    if (!perfil || ocupado) return
    setOcupado(true)
    setMensagem(null)
    setErro(null)
    try {
      const resposta = await fetch('/api/v1/auth/verificar/reenviar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: perfil.email }),
      })
      if (resposta.status === 429) {
        const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
        throw new Error(corpo.erro ?? 'Muitas tentativas. Aguarde alguns minutos.')
      }
      if (!resposta.ok) throw new Error('Não foi possível reenviar o código agora.')
      setMensagem('Código de verificação enviado para o seu e-mail.')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível reenviar o código agora.')
    } finally {
      setOcupado(false)
    }
  }

  async function encerrarSessao(id: string) {
    if (ocupado) return
    setOcupado(true)
    setErro(null)
    setMensagem(null)
    try {
      const resposta = await fetch(`/api/v1/conta/sessoes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível encerrar a sessão.')
      setMensagem('Sessão encerrada.')
      await carregar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível encerrar a sessão.')
    } finally {
      setOcupado(false)
    }
  }

  async function encerrarOutras() {
    if (ocupado) return
    setOcupado(true)
    setErro(null)
    setMensagem(null)
    try {
      const resposta = await fetch('/api/v1/conta/sessoes', { method: 'DELETE' })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        erro?: string
        encerradas?: number
      }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível encerrar as sessões.')
      setMensagem(
        corpo.encerradas && corpo.encerradas > 0
          ? `${corpo.encerradas} sessão(ões) encerrada(s).`
          : 'Nenhuma outra sessão ativa para encerrar.',
      )
      await carregar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível encerrar as sessões.')
    } finally {
      setOcupado(false)
    }
  }

  const [title, description] = COPY[screen]

  return (
    <main className="account-flow-page">
      <Header title={title} description={description} />
      <AbasAnimadas
        className="account-flow-nav"
        ariaLabel="Páginas de segurança"
        ativo={screen}
        aoSelecionar={() => undefined}
        itens={NAV.map((item) => ({ id: item.screen, label: item.label, href: item.href }))}
      />

      {erro && (
        <p className="account-flow-notice" role="alert">
          <Icon name="info" size={17} />
          <span>{erro}</span>
        </p>
      )}
      {mensagem && (
        <p className="account-flow-notice" role="status">
          <Icon name="check-circle" size={17} />
          <span>{mensagem}</span>
        </p>
      )}

      {carregando ? (
        <section className="account-flow-card" aria-busy="true">
          <p>Carregando dados da conta…</p>
        </section>
      ) : screen === 'overview' && perfil ? (
        <section className="account-flow-card">
          <div className="account-flow-section-heading">
            <div>
              <h2>Resumo de segurança</h2>
              <p>Dados reais da sua conta e da sessão atual.</p>
            </div>
          </div>
          <div className="account-flow-device">
            <span className="account-flow-icon"><Icon name="user-round" size={20} /></span>
            <div>
              <strong>{perfil.email}</strong>
              <p>{perfil.verificado ? 'E-mail verificado' : 'E-mail ainda não verificado'}</p>
              <small>Conta criada em {formatarDataHora(perfil.criadoEm)}</small>
            </div>
            <span className={perfil.verificado ? 'account-flow-pill is-current' : 'account-flow-pill is-pending'}>
              {perfil.verificado ? 'Verificado' : 'Pendente'}
            </span>
          </div>
          <div className="account-flow-device">
            <span className="account-flow-icon"><Icon name="lock-keyhole" size={20} /></span>
            <div>
              <strong>Senha de acesso</strong>
              <p>{perfil.provedor === 'senha' ? 'Senha definida nesta conta.' : 'Conta sem senha local; login pelo Google.'}</p>
              <small>Para alterar a senha, use Minha conta.</small>
            </div>
            <Link href="/conta" className="product-button">Minha conta</Link>
          </div>
          <div className="account-flow-device">
            <span className="account-flow-icon"><Icon name="layers-3" size={20} /></span>
            <div>
              <strong>{sessoes.length} sessão(ões) ativa(s)</strong>
              <p>Inclui este navegador e outros acessos ainda não expirados.</p>
              <small>A sessão atual é mantida ao encerrar as demais.</small>
            </div>
            <Link href="/conta/seguranca/dispositivos" className="product-button">Ver sessões</Link>
          </div>
          <div className="account-flow-device">
            <span className="account-flow-icon"><Icon name="lock-keyhole" size={20} /></span>
            <div>
              <strong>Privacidade e exclusão</strong>
              <p>Exporte seus dados ou solicite o encerramento da conta.</p>
              <small>O pedido de exclusão suspende o acesso e é registrado para a administração.</small>
            </div>
            <Link href="/conta/excluir" className="product-button">Abrir</Link>
          </div>
        </section>
      ) : screen === 'email' && perfil ? (
        <section className="account-flow-card">
          <div className="account-flow-copy">
            <span className="account-flow-icon"><Icon name="lock-keyhole" size={22} /></span>
            <h2>E-mail da conta</h2>
            <p>
              {perfil.verificado
                ? 'Seu e-mail está verificado. Ele é usado para login, recuperação e avisos da conta.'
                : 'Seu e-mail ainda não foi verificado. Reenvie o código e confirme para proteger a recuperação da conta.'}
            </p>
          </div>
          <div className="account-flow-status-row">
            <div>
              <span className="account-flow-label">E-mail cadastrado</span>
              <strong>{perfil.email}</strong>
              <small>{perfil.verificado ? 'Verificação concluída.' : 'Verificação pendente.'}</small>
            </div>
            <span className={perfil.verificado ? 'account-flow-pill is-current' : 'account-flow-pill is-pending'}>
              {perfil.verificado ? 'Verificado' : 'Não verificado'}
            </span>
          </div>
          {!perfil.verificado && (
            <div className="account-flow-footer">
              <p>O código de 6 dígitos expira em poucos minutos e tem limite de tentativas.</p>
              <button
                type="button"
                className="product-button product-button-primary"
                disabled={ocupado}
                onClick={() => void reenviarVerificacao()}
              >
                {ocupado ? 'Enviando…' : 'Reenviar código de verificação'}
              </button>
            </div>
          )}
        </section>
      ) : screen === 'devices' ? (
        <>
          <section className="account-flow-card">
            <div className="account-flow-section-heading">
              <div>
                <h2>Sessões ativas</h2>
                <p>Lista real das sessões ainda válidas da sua conta.</p>
              </div>
              <span className="account-flow-pill">{sessoes.length} ativa(s)</span>
            </div>
            {sessoes.length === 0 ? (
              <p className="account-flow-label">Nenhuma sessão ativa encontrada.</p>
            ) : (
              sessoes.map((sessao) => (
                <div className="account-flow-device" key={sessao.id}>
                  <span className="account-flow-icon"><Icon name="layers-3" size={20} /></span>
                  <div>
                    <strong>{sessao.atual ? 'Navegador atual' : 'Outra sessão autenticada'}</strong>
                    <p>
                      Iniciada em {formatarDataHora(sessao.criadoEm)} · expira em {formatarDataHora(sessao.expiraEm)}
                    </p>
                    <small>Identificador: {sessao.id.slice(0, 12)}…</small>
                  </div>
                  {sessao.atual ? (
                    <span className="account-flow-pill is-current">Atual</span>
                  ) : (
                    <button
                      type="button"
                      className="product-button"
                      disabled={ocupado}
                      onClick={() => void encerrarSessao(sessao.id)}
                    >
                      Encerrar
                    </button>
                  )}
                </div>
              ))
            )}
          </section>
          <div className="account-flow-footer account-flow-footer-standalone">
            <p>Encerrar uma sessão revoga o token dela no servidor imediatamente.</p>
            <button
              type="button"
              className="product-button product-button-danger"
              disabled={ocupado || sessoes.length <= 1}
              onClick={() => void encerrarOutras()}
            >
              {ocupado ? 'Encerrando…' : 'Encerrar outras sessões'}
            </button>
          </div>
        </>
      ) : null}
    </main>
  )
}

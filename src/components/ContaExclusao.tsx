'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, type FormEvent } from 'react'

import Icon from '@/components/Icon'

type DeletionScreen = 'overview' | 'review' | 'confirm'

type OrganizacaoResumo = {
  id: string
  nome: string
  papel: string
  membrosAtivos: number
  proprietariosAtivos: number
  bloqueiaExclusao: boolean
  motivo: string | null
}

type ResumoExclusao = {
  conta: {
    nome: string
    email: string
    provedor: 'senha' | 'google'
    emailVerificado: boolean
    criadoEm: string
    temSenha: boolean
  }
  resumo: {
    laudos: number
    organizacoes: OrganizacaoResumo[]
    podeExcluir: boolean
  }
}

function Header({ title, description, step }: { title: string; description: string; step: number }) {
  return (
    <>
      <header className="account-flow-heading">
        <div className="account-flow-heading-copy">
          <p className="account-flow-eyebrow">Minha conta / Exclusão</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <Link href="/conta" className="product-button account-flow-back">
          <Icon name="arrow-right" size={15} /> Voltar à conta
        </Link>
      </header>
      <div className="account-flow-stepper" aria-label="Etapas para solicitar a exclusão">
        <span className={step === 1 ? 'is-current' : step > 1 ? 'is-complete' : ''}><b>1</b> Revisar dados</span>
        <i />
        <span className={step === 2 ? 'is-current' : ''}><b>2</b> Confirmar identidade</span>
        <i />
        <span><b>3</b> Pedido registrado</span>
      </div>
    </>
  )
}

function Inventario({ resumo }: { resumo: ResumoExclusao }) {
  return (
    <div className="account-flow-inventory">
      <div>
        <span className="account-flow-icon"><Icon name="user-round" size={19} /></span>
        <div>
          <strong>Perfil e credenciais</strong>
          <p>{resumo.conta.email} · {resumo.conta.provedor === 'senha' ? 'login com senha' : 'login Google'}{resumo.conta.emailVerificado ? ' · e-mail verificado' : ' · e-mail não verificado'}</p>
        </div>
        <span className="account-flow-pill">Verificado</span>
      </div>
      <div>
        <span className="account-flow-icon"><Icon name="file-text" size={19} /></span>
        <div>
          <strong>Laudos e anexos</strong>
          <p>{resumo.resumo.laudos} laudo(s) acessível(is) pela conta. Exporte antes de continuar.</p>
        </div>
        <span className="account-flow-pill">Verificado</span>
      </div>
      <div>
        <span className="account-flow-icon"><Icon name="users" size={19} /></span>
        <div>
          <strong>Organizações</strong>
          <p>
            {resumo.resumo.organizacoes.length === 0
              ? 'Nenhuma organização ativa.'
              : resumo.resumo.organizacoes
                  .map((org) => `${org.nome} (${org.papel}, ${org.membrosAtivos} membro(s))`)
                  .join('; ')}
          </p>
        </div>
        <span className={resumo.resumo.podeExcluir ? 'account-flow-pill' : 'account-flow-pill is-warning'}>
          {resumo.resumo.podeExcluir ? 'Verificado' : 'Atenção'}
        </span>
      </div>
    </div>
  )
}

function Bloqueios({ organizacoes }: { organizacoes: OrganizacaoResumo[] }) {
  const bloqueadoras = organizacoes.filter((org) => org.bloqueiaExclusao)
  if (bloqueadoras.length === 0) return null
  return (
    <div className="account-flow-disabled-panel" role="alert">
      <strong>Resolva estes vínculos antes de excluir a conta</strong>
      {bloqueadoras.map((org) => (
        <p key={org.id}>{org.nome}: {org.motivo}</p>
      ))}
      <p>
        <Link href="/organizacao/pessoas" className="product-inline-link">Abrir Pessoas da organização</Link>
      </p>
    </div>
  )
}

export default function ContaExclusao({ screen }: { screen: DeletionScreen }) {
  const [resumo, setResumo] = useState<ResumoExclusao | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [protocolo, setProtocolo] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState('')
  const [senha, setSenha] = useState('')
  const [emailConfirmacao, setEmailConfirmacao] = useState('')

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      const resposta = await fetch('/api/v1/conta/exclusao', { cache: 'no-store' })
      const corpo = (await resposta.json().catch(() => ({}))) as ResumoExclusao & { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível carregar o resumo da conta.')
      setResumo(corpo)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar o resumo da conta.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function solicitarExclusao(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!resumo || enviando) return
    setEnviando(true)
    setErro(null)
    try {
      const resposta = await fetch('/api/v1/conta/exclusao', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmar: confirmar.trim().toUpperCase(),
          ...(resumo.conta.temSenha ? { senha } : { emailConfirmacao }),
        }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        erro?: string
        protocolo?: string
      }
      if (!resposta.ok || !corpo.protocolo) {
        throw new Error(corpo.erro ?? 'Não foi possível registrar a solicitação de exclusão.')
      }
      setProtocolo(corpo.protocolo)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível registrar a solicitação.')
    } finally {
      setEnviando(false)
    }
  }

  const isOverview = screen === 'overview'
  const isReview = screen === 'review'

  return (
    <main className="account-flow-page account-flow-delete">
      <Header
        title={
          isOverview
            ? 'Excluir conta'
            : isReview
              ? 'Revisar dados e responsabilidades'
              : 'Confirmar exclusão da conta'
        }
        description={
          isOverview
            ? 'Revise as consequências antes de iniciar um pedido de encerramento da conta.'
            : isReview
              ? 'Confira o que existe na sua conta, exporte seus dados e veja se há vínculos a resolver.'
              : 'Confirme sua identidade e registre o pedido de exclusão.'
        }
        step={isOverview ? 1 : isReview ? 1 : 2}
      />

      {erro && (
        <p className="account-flow-notice" role="alert">
          <Icon name="info" size={17} />
          <span>{erro}</span>
        </p>
      )}

      {protocolo ? (
        <section className="account-flow-card">
          <div className="account-flow-copy">
            <span className="account-flow-icon"><Icon name="check-circle" size={22} /></span>
            <h2>Solicitação registrada</h2>
            <p>
              Protocolo: <code>{protocolo}</code>
            </p>
            <p>
              Seu acesso foi suspenso e as sessões ativas foram encerradas. A administração do
              LaudoRápido recebeu o pedido por e-mail e concluirá a eliminação dos dados conforme
              as retenções legais aplicáveis.
            </p>
          </div>
          <div className="account-flow-footer">
            <p>Você já não tem acesso aos dados da conta com esta sessão.</p>
            <Link href="/" className="product-button product-button-primary">Voltar ao início</Link>
          </div>
        </section>
      ) : carregando ? (
        <section className="account-flow-card" aria-busy="true">
          <p>Carregando dados da conta…</p>
        </section>
      ) : !resumo ? (
        <section className="account-flow-card">
          <p>Não foi possível carregar os dados da conta.</p>
        </section>
      ) : isOverview ? (
        <>
          <section className="account-flow-danger">
            <span className="account-flow-danger-icon"><Icon name="info" size={20} /></span>
            <div>
              <h2>Esta ação encerra o acesso à conta</h2>
              <p>
                O pedido suspende o acesso imediatamente, encerra as sessões e é registrado na
                administração para conclusão. Exporte seus dados antes de continuar.
              </p>
            </div>
          </section>
          <section className="account-flow-card">
            <div className="account-flow-section-heading">
              <div>
                <h2>O que existe na sua conta</h2>
                <p>Resumo consultado agora no servidor.</p>
              </div>
              <span className="account-flow-pill">{resumo.resumo.laudos} laudo(s)</span>
            </div>
            <Inventario resumo={resumo} />
            <Bloqueios organizacoes={resumo.resumo.organizacoes} />
            <div className="account-flow-footer">
              <p>Você poderá revisar e exportar os dados antes de confirmar.</p>
              <Link
                href="/conta/excluir/revisao"
                className="product-button product-button-primary product-button-shine"
              >
                <Icon name="file-text" size={16} /> <span>Revisar dados e continuar</span>
              </Link>
            </div>
          </section>
        </>
      ) : isReview ? (
        <>
          <section className="account-flow-card">
            <div className="account-flow-section-heading">
              <div>
                <h2>Revisar dados e responsabilidades</h2>
                <p>Dados reais da sua conta no servidor.</p>
              </div>
              <span className="account-flow-pill">{resumo.resumo.podeExcluir ? 'Pronto' : 'Pendência'}</span>
            </div>
            <Inventario resumo={resumo} />
            <Bloqueios organizacoes={resumo.resumo.organizacoes} />
            <div className="account-flow-footer">
              <p>Baixe uma cópia em JSON dos seus dados antes de continuar.</p>
              <a href="/api/v1/conta/exportar" download className="product-button">
                <Icon name="download" size={15} /> Exportar meus dados
              </a>
            </div>
          </section>
          <section className="account-flow-card">
            <h2>Antes da confirmação</h2>
            <ul className="account-flow-list">
              <li>Transfira a propriedade ou remova membros em organizações com outras pessoas.</li>
              <li>Baixe documentos e anexos que você precise guardar.</li>
              <li>Confira períodos de retenção e obrigações contratuais aplicáveis.</li>
            </ul>
            <div className="account-flow-footer">
              <Link href="/conta/excluir" className="product-button">Voltar à visão geral</Link>
              {resumo.resumo.podeExcluir ? (
                <Link
                  href="/conta/excluir/confirmar"
                  className="product-button product-button-primary product-button-pushable"
                >
                  Ir para confirmação <Icon name="arrow-right" size={15} />
                </Link>
              ) : (
                <span className="account-flow-label">Resolva as pendências acima para avançar.</span>
              )}
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="account-flow-danger">
            <span className="account-flow-danger-icon"><Icon name="lock-keyhole" size={20} /></span>
            <div>
              <h2>Confirmação de identidade</h2>
              <p>
                O servidor valida sua senha ou e-mail da conta, registra o protocolo, envia o
                pedido à administração e encerra suas sessões imediatamente.
              </p>
            </div>
          </section>
          <section className="account-flow-card">
            <h2>Confirmar solicitação</h2>
            <Bloqueios organizacoes={resumo.resumo.organizacoes} />
            {resumo.resumo.podeExcluir ? (
              <form onSubmit={(evento) => void solicitarExclusao(evento)}>
                {resumo.conta.temSenha ? (
                  <div className="account-flow-field">
                    <label htmlFor="exclusao-senha">Senha atual</label>
                    <input
                      id="exclusao-senha"
                      className="product-input"
                      type="password"
                      autoComplete="current-password"
                      value={senha}
                      onChange={(evento) => setSenha(evento.target.value)}
                      required
                    />
                    <small>Confirme sua senha para autorizar o pedido.</small>
                  </div>
                ) : (
                  <div className="account-flow-field">
                    <label htmlFor="exclusao-email">Digite o e-mail da conta</label>
                    <input
                      id="exclusao-email"
                      className="product-input"
                      type="email"
                      autoComplete="email"
                      value={emailConfirmacao}
                      onChange={(evento) => setEmailConfirmacao(evento.target.value)}
                      placeholder={resumo.conta.email}
                      required
                    />
                    <small>Sua conta usa login Google; confirme digitando {resumo.conta.email}.</small>
                  </div>
                )}
                <div className="account-flow-field">
                  <label htmlFor="exclusao-confirmar">Digite EXCLUIR para confirmar</label>
                  <input
                    id="exclusao-confirmar"
                    className="product-input"
                    value={confirmar}
                    onChange={(evento) => setConfirmar(evento.target.value)}
                    placeholder="EXCLUIR"
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="account-flow-footer">
                  <Link href="/conta/excluir/revisao" className="product-button">Voltar à revisão</Link>
                  <button
                    type="submit"
                    className="product-button product-button-danger"
                    disabled={enviando || confirmar.trim().toUpperCase() !== 'EXCLUIR'}
                  >
                    {enviando ? 'Registrando…' : 'Solicitar exclusão'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="account-flow-footer">
                <Link href="/conta/excluir/revisao" className="product-button">Voltar à revisão</Link>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}

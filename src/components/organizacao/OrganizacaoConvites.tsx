'use client'

import { useCallback, useEffect, useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon from '@/components/Icon'
import { PAPEL_ROTULO, useOrganizacao, type PapelOrganizacao } from './OrganizacaoShell'

type Canal = 'email' | 'link' | 'codigo'

type Convite = {
  id: string
  email: string | null
  papel: PapelOrganizacao
  canal: Canal
  status: 'pendente' | 'aceito' | 'revogado' | 'expirado'
  mensagem: string | null
  criadoEm: string | null
  expiraEm: string
  aceitoEm: string | null
  criadoPorNome: string | null
}

type ConviteCriado = {
  convite: Convite
  token: string
  codigo: string | null
  link: string
}

const CANAIS = [
  { id: 'email', label: 'Por e-mail', icon: 'user-plus' as const },
  { id: 'link', label: 'Link', icon: 'external-link' as const },
  { id: 'codigo', label: 'Código', icon: 'lock-keyhole' as const },
]

const PAPEIS_CONVITE: PapelOrganizacao[] = ['colaborador', 'leitor', 'admin']

const PASSOS = [
  {
    titulo: 'Escolha o canal',
    texto: 'E-mail para uma pessoa específica, link para um grupo ou código curto para ler em voz alta.',
  },
  {
    titulo: 'Defina o papel inicial',
    texto: 'O convite nasce com o menor acesso necessário. O papel pode ser ajustado depois em Pessoas.',
  },
  {
    titulo: 'Acompanhe a entrada',
    texto: 'Convites pendentes, expirados e aceitos ficam na mesma lista, com prazo e autor visíveis.',
  },
]

const STATUS_ROTULO: Record<Convite['status'], string> = {
  pendente: 'Pendente',
  aceito: 'Aceito',
  revogado: 'Revogado',
  expirado: 'Expirado',
}

function formatarData(valor: string | null): string {
  if (!valor) return '—'
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return '—'
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function OrganizacaoConvites() {
  const { papel } = useOrganizacao()
  const [canal, setCanal] = useState<Canal>('email')
  const [email, setEmail] = useState('')
  const [papelConvite, setPapelConvite] = useState<PapelOrganizacao>('colaborador')
  const [mensagem, setMensagem] = useState('')
  const [convites, setConvites] = useState<Convite[]>([])
  const [criado, setCriado] = useState<ConviteCriado | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [criando, setCriando] = useState(false)
  const [revogando, setRevogando] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const podeGerir = papel === 'proprietario' || papel === 'admin'

  const carregar = useCallback(async () => {
    if (!podeGerir) return
    setCarregando(true)
    try {
      const resposta = await fetch('/api/v1/organizacao/convites')
      const corpo = (await resposta.json().catch(() => ({}))) as {
        convites?: Convite[]
        erro?: string
      }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível carregar os convites.')
      setConvites(Array.isArray(corpo.convites) ? corpo.convites : [])
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar os convites.')
    } finally {
      setCarregando(false)
    }
  }, [podeGerir])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function criar() {
    if (criando) return
    setCriando(true)
    setErro('')
    setCopiado(false)

    try {
      const resposta = await fetch('/api/v1/organizacao/convites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          canal,
          email: canal === 'email' ? email : null,
          papel: papelConvite,
          mensagem: mensagem.trim() || null,
        }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as ConviteCriado & { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível criar o convite.')

      setCriado(corpo)
      setEmail('')
      setMensagem('')
      await carregar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível criar o convite.')
    } finally {
      setCriando(false)
    }
  }

  async function revogar(id: string) {
    if (revogando) return
    setRevogando(id)
    setErro('')
    try {
      const resposta = await fetch(`/api/v1/organizacao/convites/${id}`, { method: 'DELETE' })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível revogar o convite.')
      await carregar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível revogar o convite.')
    } finally {
      setRevogando(null)
    }
  }

  async function copiar(valor: string) {
    try {
      await navigator.clipboard.writeText(valor)
      setCopiado(true)
    } catch {
      setErro('Não foi possível copiar. Selecione o texto manualmente.')
    }
  }

  const pendentes = convites.filter((item) => item.status === 'pendente')

  return (
    <>
      <section className="product-card org-convite-cabecalho">
        <div className="product-section-heading">
          <div>
            <h2>Convidar para a organização</h2>
            <p>
              O convite cria um vínculo pendente com prazo e autor. O e-mail entra na caixa de
              saída do servidor e o link pode ser copiado na hora.
            </p>
          </div>
          <span className="product-status product-status-muted">
            {pendentes.length} {pendentes.length === 1 ? 'pendente' : 'pendentes'}
          </span>
        </div>

        {!podeGerir ? (
          <div className="product-disabled-note">
            Seu papel atual não permite convidar pessoas. Peça a um proprietário ou administrador.
          </div>
        ) : (
          <>
            <AbasAnimadas
              ariaLabel="Canal do convite"
              ativo={canal}
              aoSelecionar={(id) => setCanal(id as Canal)}
              itens={CANAIS}
            />

            <div className="org-convite-grade">
              <div className="org-convite-form">
                {canal === 'email' && (
                  <>
                    <label className="org-campo">
                      <span>E-mail da pessoa</span>
                      <input
                        type="email"
                        value={email}
                        placeholder="nome@empresa.com"
                        autoComplete="email"
                        onChange={(evento) => setEmail(evento.target.value)}
                      />
                      <small>O convite é vinculado a este e-mail. A pessoa entra com a própria conta.</small>
                    </label>

                    <label className="org-campo">
                      <span>Papel inicial</span>
                      <select
                        value={papelConvite}
                        onChange={(evento) => setPapelConvite(evento.target.value as PapelOrganizacao)}
                      >
                        {PAPEIS_CONVITE.map((item) => (
                          <option key={item} value={item}>{PAPEL_ROTULO[item]}</option>
                        ))}
                      </select>
                      <small>Administrador só deve ser usado quando a pessoa realmente for gerir a equipe.</small>
                    </label>

                    <label className="org-campo">
                      <span>Mensagem (opcional)</span>
                      <textarea
                        value={mensagem}
                        maxLength={280}
                        rows={3}
                        placeholder="Ex.: Este é o espaço da equipe de campo."
                        onChange={(evento) => setMensagem(evento.target.value)}
                      />
                      <small>{mensagem.length}/280 caracteres.</small>
                    </label>
                  </>
                )}

                {canal === 'link' && (
                  <div className="org-canal-explicacao">
                    <span className="org-canal-icone"><Icon name="external-link" size={20} /></span>
                    <div>
                      <strong>Link de convite com prazo</strong>
                      <p>
                        O link é de uso controlado, com expiração em 7 dias. Quem abrir entra na
                        organização com o papel escolhido, depois de autenticar ou criar a conta.
                      </p>
                    </div>
                  </div>
                )}

                {canal === 'codigo' && (
                  <div className="org-canal-explicacao">
                    <span className="org-canal-icone"><Icon name="lock-keyhole" size={20} /></span>
                    <div>
                      <strong>Código curto para leitura</strong>
                      <p>
                        Um código de 6 caracteres, válido por 7 dias, para quando o e-mail não é o
                        melhor caminho. O código nunca concede acesso sozinho: exige login.
                      </p>
                    </div>
                  </div>
                )}

                <div className="org-convite-acoes">
                  <button
                    type="button"
                    className="product-button product-button-primary"
                    onClick={() => void criar()}
                    disabled={criando || (canal === 'email' && !email.trim())}
                  >
                    <Icon name="user-plus" size={16} />
                    {criando
                      ? 'Gerando…'
                      : canal === 'email'
                        ? 'Enviar convite'
                        : canal === 'link'
                          ? 'Gerar link'
                          : 'Gerar código'}
                  </button>
                  <span className="product-help">
                    {canal === 'email'
                      ? 'O e-mail fica na caixa de saída e o link aparece para copiar.'
                      : 'O link e o código aparecem aqui e podem ser copiados.'}
                  </span>
                </div>
              </div>

              <aside className="org-convite-lateral">
                <p className="product-eyebrow">Como funciona</p>
                <ol className="org-passos">
                  {PASSOS.map((passo, indice) => (
                    <li key={passo.titulo}>
                      <span className="org-passo-numero">{indice + 1}</span>
                      <span>
                        <strong>{passo.titulo}</strong>
                        <small>{passo.texto}</small>
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="product-disabled-note">
                  O convite não abre o acervo inteiro: cada laudo continua dependendo de autoria,
                  pasta e concessões.
                </div>
              </aside>
            </div>
          </>
        )}

        {criado && (
          <div className="org-convite-resultado" role="status">
            <div>
              <strong>Convite criado</strong>
              <small>
                {criado.convite.email ?? 'Link de uso controlado'} · expira em{' '}
                {formatarData(criado.convite.expiraEm)}
              </small>
            </div>
            <div className="org-convite-link">
              <input readOnly value={criado.link} aria-label="Link do convite" />
              <button
                type="button"
                className="product-button"
                onClick={() => void copiar(criado.link)}
              >
                <Icon name="copy" size={15} />
                {copiado ? 'Copiado' : 'Copiar link'}
              </button>
            </div>
            {criado.codigo && (
              <p className="org-convite-codigo">
                Código: <strong>{criado.codigo}</strong>
              </p>
            )}
          </div>
        )}

        {erro && (
          <p className="org-convite-erro" role="alert">{erro}</p>
        )}
      </section>

      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Convites da organização</h2>
            <p>Quem ainda não entrou, com prazo e papel definidos no envio.</p>
          </div>
          <button type="button" className="product-button" onClick={() => void carregar()} disabled={carregando || !podeGerir}>
            <Icon name="refresh-cw" size={15} />
            {carregando ? 'Atualizando…' : 'Atualizar'}
          </button>
        </div>

        {carregando ? (
          <div className="org-skeleton" role="status" aria-busy="true" aria-label="Carregando convites">
            <div className="skeleton org-skeleton-linha" />
            <div className="skeleton org-skeleton-linha" />
          </div>
        ) : convites.length === 0 ? (
          <div className="org-vazio">
            <span className="org-vazio-icone"><Icon name="user-plus" size={22} /></span>
            <strong>Nenhum convite ainda</strong>
            <p>Quando você convidar alguém, o convite aparece aqui com prazo, papel e autor.</p>
          </div>
        ) : (
          <ul className="org-convite-lista">
            {convites.map((item) => (
              <li key={item.id}>
                <span className="org-convite-pessoa">
                  <strong>{item.email ?? 'Link de convite'}</strong>
                  <small>
                    {PAPEL_ROTULO[item.papel]} · {item.canal} · criado por {item.criadoPorNome ?? '—'}
                  </small>
                </span>
                <span className={`product-status ${item.status === 'pendente' ? 'product-status-warning' : 'product-status-muted'}`}>
                  {STATUS_ROTULO[item.status]}
                </span>
                <small className="org-convite-prazo">
                  {item.status === 'aceito'
                    ? `Aceito em ${formatarData(item.aceitoEm)}`
                    : `Expira em ${formatarData(item.expiraEm)}`}
                </small>
                {item.status === 'pendente' && podeGerir && (
                  <button
                    type="button"
                    className="product-button org-convite-revogar"
                    onClick={() => void revogar(item.id)}
                    disabled={revogando === item.id}
                  >
                    {revogando === item.id ? 'Revogando…' : 'Revogar'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="shield-check" size={17} /></span>
        <div>
          <strong>Convite não é permissão</strong>
          <p>
            Aceitar o convite cria o vínculo com a organização. O acesso a cada laudo continua
            dependendo de autoria, pasta e concessões explícitas.
          </p>
        </div>
      </aside>
    </>
  )
}

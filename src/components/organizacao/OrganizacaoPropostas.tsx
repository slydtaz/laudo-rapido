'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import Icon from '@/components/Icon'
import { useOrganizacao } from './OrganizacaoShell'

type TipoProposta = 'criar_laudo' | 'editar_laudo'
type StatusProposta = 'pendente' | 'aprovada' | 'rejeitada' | 'cancelada'

type Proposta = {
  id: string
  tipo: TipoProposta
  status: StatusProposta
  visitaId: string | null
  pastaId: string | null
  autorId: string | null
  autorNome: string
  autorEmail: string | null
  dados: { cliente: string; tipo: string; observacoes: string }
  observacao: string | null
  motivoRejeicao: string | null
  revisadoEm: string | null
  criadoEm: string | null
  visitaCliente: string | null
}

type Visita = {
  id: string
  status: string
  dados?: { cliente?: string; tipo?: string; observacoes?: string }
}

type Pasta = {
  id: string
  nome: string
  parentId: string | null
  escopo: string
}

const STATUS_ROTULO: Record<StatusProposta, string> = {
  pendente: 'Aguardando revisão',
  aprovada: 'Aprovada',
  rejeitada: 'Rejeitada',
  cancelada: 'Cancelada',
}

function formatarData(valor: string | null): string {
  if (!valor) return '—'
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return '—'
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusClasse(status: StatusProposta): string {
  if (status === 'pendente') return 'product-status product-status-warning'
  if (status === 'aprovada') return 'product-status'
  return 'product-status product-status-muted'
}

export default function OrganizacaoPropostas() {
  const { papel, email } = useOrganizacao()
  const podeRevisar = papel === 'proprietario' || papel === 'admin'

  const [propostas, setPropostas] = useState<Proposta[]>([])
  const [visitas, setVisitas] = useState<Visita[]>([])
  const [pastas, setPastas] = useState<Pasta[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [criando, setCriando] = useState(false)
  const [revisando, setRevisando] = useState<string | null>(null)

  const [tipo, setTipo] = useState<TipoProposta>('criar_laudo')
  const [visitaId, setVisitaId] = useState('')
  const [pastaId, setPastaId] = useState('')
  const [cliente, setCliente] = useState('')
  const [tipoLaudo, setTipoLaudo] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [observacao, setObservacao] = useState('')

  const caminhoPasta = useMemo(() => {
    const porId = new Map(pastas.map((pasta) => [pasta.id, pasta]))
    return (id: string): string => {
      const partes: string[] = []
      let atual = porId.get(id)
      for (let i = 0; i < 8 && atual; i += 1) {
        partes.unshift(atual.nome)
        atual = atual.parentId ? porId.get(atual.parentId) : undefined
      }
      return partes.join(' / ')
    }
  }, [pastas])

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const [respostaPropostas, respostaVisitas, respostaPastas] = await Promise.all([
        fetch('/api/v1/propostas'),
        fetch('/api/v1/visitas'),
        fetch('/api/v1/pastas'),
      ])

      const corpoPropostas = (await respostaPropostas.json().catch(() => ({}))) as {
        propostas?: Proposta[]
        erro?: string
      }
      if (!respostaPropostas.ok) {
        throw new Error(corpoPropostas.erro ?? 'Não foi possível carregar as propostas.')
      }
      setPropostas(Array.isArray(corpoPropostas.propostas) ? corpoPropostas.propostas : [])

      if (respostaVisitas.ok) {
        const corpo = (await respostaVisitas.json().catch(() => ({}))) as { visitas?: Visita[] }
        setVisitas(Array.isArray(corpo.visitas) ? corpo.visitas : [])
      }
      if (respostaPastas.ok) {
        const corpo = (await respostaPastas.json().catch(() => ({}))) as { pastas?: Pasta[] }
        setPastas(Array.isArray(corpo.pastas) ? corpo.pastas : [])
      }
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar as propostas.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  function selecionarVisita(id: string) {
    setVisitaId(id)
    const visita = visitas.find((item) => item.id === id)
    if (visita?.dados) {
      setCliente(visita.dados.cliente ?? '')
      setTipoLaudo(visita.dados.tipo ?? '')
      setObservacoes(visita.dados.observacoes ?? '')
    }
  }

  async function enviar() {
    if (criando) return
    setErro('')
    setSucesso('')

    if (!cliente.trim() || !tipoLaudo.trim()) {
      setErro('Informe o cliente e o tipo do laudo.')
      return
    }
    if (tipo === 'editar_laudo' && !visitaId) {
      setErro('Escolha o laudo que será alterado.')
      return
    }

    setCriando(true)
    try {
      const resposta = await fetch('/api/v1/propostas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo,
          visitaId: tipo === 'editar_laudo' ? visitaId : null,
          pastaId: pastaId || null,
          dados: {
            cliente: cliente.trim(),
            tipo: tipoLaudo.trim(),
            observacoes: observacoes.trim(),
          },
          observacao: observacao.trim() || null,
        }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível enviar a proposta.')

      setSucesso('Proposta enviada. Um moderador vai revisar antes de aplicar.')
      setVisitaId('')
      setPastaId('')
      setCliente('')
      setTipoLaudo('')
      setObservacoes('')
      setObservacao('')
      await carregar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível enviar a proposta.')
    } finally {
      setCriando(false)
    }
  }

  async function aprovar(id: string) {
    if (revisando) return
    setRevisando(id)
    setErro('')
    setSucesso('')
    try {
      const resposta = await fetch(`/api/v1/propostas/${id}/aprovar`, { method: 'POST' })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível aprovar a proposta.')
      setSucesso('Proposta aprovada e aplicada.')
      await carregar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível aprovar a proposta.')
    } finally {
      setRevisando(null)
    }
  }

  async function rejeitar(id: string) {
    if (revisando) return
    const motivo = window.prompt('Motivo da rejeição (opcional):') ?? null
    if (motivo === null) return

    setRevisando(id)
    setErro('')
    setSucesso('')
    try {
      const resposta = await fetch(`/api/v1/propostas/${id}/rejeitar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo: motivo.trim() || null }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível rejeitar a proposta.')
      setSucesso('Proposta rejeitada.')
      await carregar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível rejeitar a proposta.')
    } finally {
      setRevisando(null)
    }
  }

  async function cancelar(id: string) {
    if (revisando) return
    setRevisando(id)
    setErro('')
    setSucesso('')
    try {
      const resposta = await fetch(`/api/v1/propostas/${id}`, { method: 'DELETE' })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível cancelar a proposta.')
      setSucesso('Proposta cancelada.')
      await carregar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível cancelar a proposta.')
    } finally {
      setRevisando(null)
    }
  }

  const pendentes = propostas.filter((item) => item.status === 'pendente').length

  return (
    <>
      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Propor uma mudança</h2>
            <p>
              Crie um laudo ou proponha uma alteração. Sem permissão de edição direta, a mudança
              fica aguardando revisão de um proprietário ou administrador.
            </p>
          </div>
          <span className="product-status product-status-muted">
            {pendentes} {pendentes === 1 ? 'pendente' : 'pendentes'}
          </span>
        </div>

        <div className="org-proposta-form">
          <div className="org-proposta-grade">
            <label className="org-campo">
              <span>Tipo de proposta</span>
              <select value={tipo} onChange={(evento) => setTipo(evento.target.value as TipoProposta)}>
                <option value="criar_laudo">Criar novo laudo</option>
                <option value="editar_laudo">Alterar laudo existente</option>
              </select>
            </label>

            <label className="org-campo">
              <span>Pasta de destino</span>
              <select value={pastaId} onChange={(evento) => setPastaId(evento.target.value)}>
                <option value="">Sem pasta (pessoal)</option>
                {pastas.map((pasta) => (
                  <option key={pasta.id} value={pasta.id}>
                    {caminhoPasta(pasta.id)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {tipo === 'editar_laudo' && (
            <label className="org-campo">
              <span>Laudo que será alterado</span>
              <select value={visitaId} onChange={(evento) => selecionarVisita(evento.target.value)}>
                <option value="">Escolha um laudo</option>
                {visitas.map((visita) => (
                  <option key={visita.id} value={visita.id}>
                    {visita.dados?.cliente?.trim() || 'Cliente não informado'} · {visita.status}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="org-proposta-grade">
            <label className="org-campo">
              <span>Cliente</span>
              <input
                type="text"
                value={cliente}
                maxLength={200}
                placeholder="Nome do cliente"
                onChange={(evento) => setCliente(evento.target.value)}
              />
            </label>
            <label className="org-campo">
              <span>Tipo de serviço</span>
              <input
                type="text"
                value={tipoLaudo}
                maxLength={100}
                placeholder="Ex.: HVAC, elétrica"
                onChange={(evento) => setTipoLaudo(evento.target.value)}
              />
            </label>
          </div>

          <label className="org-campo">
            <span>Observações do laudo</span>
            <textarea
              value={observacoes}
              maxLength={2000}
              rows={4}
              placeholder="Descreva o serviço, o problema e o que foi feito."
              onChange={(evento) => setObservacoes(evento.target.value)}
            />
            <small>{observacoes.length}/2000 caracteres.</small>
          </label>

          <label className="org-campo">
            <span>Mensagem para o moderador (opcional)</span>
            <textarea
              value={observacao}
              maxLength={500}
              rows={2}
              placeholder="Explique o contexto da mudança."
              onChange={(evento) => setObservacao(evento.target.value)}
            />
            <small>{observacao.length}/500 caracteres.</small>
          </label>

          <div className="org-proposta-acoes">
            <button
              type="button"
              className="product-button product-button-primary"
              onClick={() => void enviar()}
              disabled={criando}
            >
              <Icon name="file-check" size={16} />
              {criando ? 'Enviando…' : 'Enviar proposta'}
            </button>
            <span className="product-help">
              A mudança só é aplicada depois da aprovação de um moderador.
            </span>
          </div>

          {erro && <p className="org-convite-erro" role="alert">{erro}</p>}
          {sucesso && <p className="product-status" role="status">{sucesso}</p>}
        </div>
      </section>

      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Propostas da organização</h2>
            <p>Mudanças aguardando revisão, aprovadas, rejeitadas e canceladas.</p>
          </div>
          <button type="button" className="product-button" onClick={() => void carregar()} disabled={carregando}>
            <Icon name="refresh-cw" size={15} />
            {carregando ? 'Atualizando…' : 'Atualizar'}
          </button>
        </div>

        {carregando ? (
          <div className="org-skeleton" role="status" aria-busy="true" aria-label="Carregando propostas">
            <div className="skeleton org-skeleton-linha" />
            <div className="skeleton org-skeleton-linha" />
          </div>
        ) : propostas.length === 0 ? (
          <div className="org-vazio">
            <span className="org-vazio-icone"><Icon name="file-check" size={22} /></span>
            <strong>Nenhuma proposta ainda</strong>
            <p>Quando alguém propuser uma criação ou alteração, ela aparece aqui para revisão.</p>
          </div>
        ) : (
          <ul className="org-proposta-lista">
            {propostas.map((proposta) => (
              <li key={proposta.id} className="org-proposta-item">
                <div className="org-proposta-topo">
                  <div className="org-proposta-meta">
                    <span className={`product-status ${proposta.tipo === 'criar_laudo' ? '' : 'product-status-muted'}`}>
                      {proposta.tipo === 'criar_laudo' ? 'Novo laudo' : 'Alteração'}
                    </span>
                    <span>{proposta.autorNome}</span>
                    <span>{formatarData(proposta.criadoEm)}</span>
                    {proposta.visitaCliente && <span>Laudo: {proposta.visitaCliente}</span>}
                  </div>
                  <span className={statusClasse(proposta.status)}>{STATUS_ROTULO[proposta.status]}</span>
                </div>

                <div className="org-proposta-dados">
                  <strong>{proposta.dados.cliente} · {proposta.dados.tipo}</strong>
                  <small>{proposta.dados.observacoes || 'Sem observações.'}</small>
                  {proposta.observacao && <small>Mensagem: {proposta.observacao}</small>}
                </div>

                {proposta.motivoRejeicao && (
                  <p className="org-proposta-motivo">Motivo da rejeição: {proposta.motivoRejeicao}</p>
                )}

                {proposta.status === 'pendente' && (
                  <div className="org-proposta-acoes">
                    {podeRevisar && (
                      <>
                        <button
                          type="button"
                          className="product-button product-button-primary"
                          onClick={() => void aprovar(proposta.id)}
                          disabled={revisando === proposta.id}
                          aria-label={`Aprovar proposta de ${proposta.dados.cliente}`}
                        >
                          <Icon name="check" size={15} />
                          {revisando === proposta.id ? 'Aplicando…' : 'Aprovar'}
                        </button>
                        <button
                          type="button"
                          className="product-button"
                          onClick={() => void rejeitar(proposta.id)}
                          disabled={revisando === proposta.id}
                          aria-label={`Rejeitar proposta de ${proposta.dados.cliente}`}
                        >
                          Rejeitar
                        </button>
                      </>
                    )}
                    {proposta.autorEmail === email && (
                      <button
                        type="button"
                        className="product-button"
                        onClick={() => void cancelar(proposta.id)}
                        disabled={revisando === proposta.id}
                        aria-label={`Cancelar proposta de ${proposta.dados.cliente}`}
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="shield-check" size={17} /></span>
        <div>
          <strong>Revisão antes de aplicar</strong>
          <p>
            A aprovação cria ou atualiza o laudo com o histórico e a trilha de atividade. Um laudo
            entregue continua somente leitura e a proposta é recusada.
          </p>
        </div>
      </aside>
    </>
  )
}

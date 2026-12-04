'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import Icon from '@/components/Icon'
import { useToast } from '@/components/ToastProvider'

type Papel = 'proprietario' | 'admin' | 'colaborador' | 'leitor'
type Prioridade = 'alta' | 'media' | 'baixa'
type StatusMembro = 'ativo' | 'suspenso' | 'convidado'

type Membro = {
  id: string
  nome: string
  email: string
  papel: Papel
  prioridade: Prioridade
  statusMembro: StatusMembro
  criadoEm: string | null
}

const PAPEIS: Array<{ valor: Papel; rotulo: string }> = [
  { valor: 'proprietario', rotulo: 'Proprietário' },
  { valor: 'admin', rotulo: 'Administrador' },
  { valor: 'colaborador', rotulo: 'Colaborador' },
  { valor: 'leitor', rotulo: 'Somente leitura' },
]

const PRIORIDADES: Array<{ valor: Prioridade; rotulo: string }> = [
  { valor: 'alta', rotulo: 'Prioridade alta' },
  { valor: 'media', rotulo: 'Prioridade média' },
  { valor: 'baixa', rotulo: 'Prioridade baixa' },
]

const STATUS: Array<{ valor: StatusMembro; rotulo: string }> = [
  { valor: 'ativo', rotulo: 'Ativo' },
  { valor: 'suspenso', rotulo: 'Suspenso' },
  { valor: 'convidado', rotulo: 'Convidado' },
]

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

export default function WorkspaceDesign() {
  const { avisar } = useToast()
  const [membros, setMembros] = useState<Membro[]>([])
  const [carregando, setCarregando] = useState(true)
  const [falhou, setFalhou] = useState(false)
  const [salvandoId, setSalvandoId] = useState<string | null>(null)

  async function carregar() {
    setCarregando(true)
    setFalhou(false)
    try {
      const resposta = await fetch('/api/v1/organizacao/membros')
      if (!resposta.ok) throw new Error('organização indisponível')
      const corpo = (await resposta.json()) as { membros?: Membro[] }
      setMembros(Array.isArray(corpo.membros) ? corpo.membros : [])
    } catch {
      setFalhou(true)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  async function atualizar(id: string, campo: 'papel' | 'prioridade' | 'statusMembro', valor: string) {
    setSalvandoId(id)
    try {
      const resposta = await fetch(`/api/v1/organizacao/membros/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ [campo]: valor }),
      })
      if (!resposta.ok) {
        const erro = (await resposta.json().catch(() => null)) as { erro?: string } | null
        throw new Error(erro?.erro ?? 'Não foi possível atualizar o membro.')
      }
      const corpo = (await resposta.json()) as { membro: Membro }
      setMembros((atuais) => atuais.map((membro) => (membro.id === id ? corpo.membro : membro)))
      avisar('Membro atualizado.')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível atualizar o membro.', 'erro')
    } finally {
      setSalvandoId(null)
    }
  }

  const ativos = membros.filter((membro) => membro.statusMembro === 'ativo').length
  const proprietarios = membros.filter((membro) => membro.papel === 'proprietario').length

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Workspace · organização</p>
          <h1>Equipe e workspace</h1>
          <p>Gerencie papéis, prioridades e status das pessoas que trabalham nos laudos.</p>
        </div>
        <div className="product-actions">
          <Link href="/conta" className="product-button">Voltar à conta</Link>
          <button
            type="button"
            className="product-button product-button-primary"
            disabled
            title="Convites por e-mail entram na próxima etapa de RBAC."
          >
            <Icon name="user-plus" size={16} /> Convidar membro
          </button>
        </div>
      </header>

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="info" size={17} /></span>
        <div>
          <strong>Organização conectada ao servidor</strong>
          <p>Papéis, prioridades e status são persistidos. Convites, aceite e transferência de propriedade ainda dependem do fluxo de identidade da próxima etapa.</p>
        </div>
      </aside>

      <section className="product-stats" aria-label="Resumo da organização">
        <div className="product-stat"><strong>{String(membros.length).padStart(2, '0')}</strong><span>Membros</span></div>
        <div className="product-stat"><strong>{String(ativos).padStart(2, '0')}</strong><span>Ativos</span></div>
        <div className="product-stat"><strong>{String(proprietarios).padStart(2, '0')}</strong><span>Proprietários</span></div>
      </section>

      <section className="product-card">
        <div className="product-section-heading">
          <div><h2>Membros do workspace</h2><p>Somente proprietário e administrador podem alterar estas configurações.</p></div>
          <span className="product-status product-status-muted">RBAC básico</span>
        </div>

        {carregando ? (
          <div className="product-disabled-note">Carregando membros…</div>
        ) : falhou ? (
          <div className="product-disabled-note" role="alert">
            Não foi possível carregar os membros.
            <button type="button" className="product-button" style={{ marginLeft: 10 }} onClick={() => void carregar()}>
              Tentar novamente
            </button>
          </div>
        ) : membros.length === 0 ? (
          <div className="product-disabled-note">Nenhum membro neste workspace.</div>
        ) : (
          <div className="product-workspace-members">
            {membros.map((membro) => (
              <div className="product-workspace-member" key={membro.id}>
                <span className="product-avatar">{iniciais(membro.nome)}</span>
                <div className="product-workspace-identity">
                  <strong>{membro.nome}</strong>
                  <small>{membro.email}</small>
                </div>
                <select
                  className="product-select"
                  aria-label={`Papel de ${membro.nome}`}
                  value={membro.papel}
                  disabled={salvandoId === membro.id}
                  onChange={(evento) => void atualizar(membro.id, 'papel', evento.target.value)}
                >
                  {PAPEIS.map((papel) => <option key={papel.valor} value={papel.valor}>{papel.rotulo}</option>)}
                </select>
                <select
                  className="product-select"
                  aria-label={`Prioridade de ${membro.nome}`}
                  value={membro.prioridade}
                  disabled={salvandoId === membro.id}
                  onChange={(evento) => void atualizar(membro.id, 'prioridade', evento.target.value)}
                >
                  {PRIORIDADES.map((prioridade) => <option key={prioridade.valor} value={prioridade.valor}>{prioridade.rotulo}</option>)}
                </select>
                <select
                  className="product-select"
                  aria-label={`Status de ${membro.nome}`}
                  value={membro.statusMembro}
                  disabled={salvandoId === membro.id}
                  onChange={(evento) => void atualizar(membro.id, 'statusMembro', evento.target.value)}
                >
                  {STATUS.map((status) => <option key={status.valor} value={status.valor}>{status.rotulo}</option>)}
                </select>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="product-card">
        <h2>Entenda os papéis</h2>
        <div className="product-role-explainer"><span className="product-card-icon"><Icon name="crown" size={18} /></span><div><strong>Proprietário</strong><p>Responsável pelo workspace, seus membros e transferência de propriedade.</p></div></div>
        <div className="product-role-explainer"><span className="product-card-icon"><Icon name="users" size={18} /></span><div><strong>Administrador</strong><p>Gerencia pessoas e documentos somente dentro da própria organização.</p></div></div>
        <div className="product-role-explainer"><span className="product-card-icon"><Icon name="file-check" size={18} /></span><div><strong>Colaborador e leitura</strong><p>Permissões específicas para criar, editar, consultar ou baixar laudos.</p></div></div>
      </section>
    </main>
  )
}

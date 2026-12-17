'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'

import Icon from '@/components/Icon'

type Permissao = {
  usuarioId: string
  nome: string
  email: string
  nivel: 'leitura' | 'edicao'
  criadoEm: string | null
}

type Membro = {
  id: string
  nome: string
  email: string
  papel: string
  statusMembro: string
}

type Visita = {
  id: string
  dados: { cliente?: string; tipo?: string }
}

const NIVEL_ROTULO: Record<string, string> = {
  leitura: 'Leitura',
  edicao: 'Leitura e edição',
}

function formatarData(iso: string | null): string {
  if (!iso) return '—'
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return '—'
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function LaudoCompartilhar({ visitaId }: { visitaId: string }) {
  const [visita, setVisita] = useState<Visita | null>(null)
  const [permissoes, setPermissoes] = useState<Permissao[]>([])
  const [membros, setMembros] = useState<Membro[]>([])
  const [emailAtual, setEmailAtual] = useState('')
  const [escolhido, setEscolhido] = useState('')
  const [nivel, setNivel] = useState<'leitura' | 'edicao'>('leitura')
  const [carregando, setCarregando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      const [rVisita, rPermissoes, rMembros, rConta] = await Promise.all([
        fetch(`/api/v1/visitas/${encodeURIComponent(visitaId)}`, { cache: 'no-store' }),
        fetch(`/api/v1/visitas/${encodeURIComponent(visitaId)}/permissoes`, { cache: 'no-store' }),
        fetch('/api/v1/organizacao/membros', { cache: 'no-store' }),
        fetch('/api/v1/conta', { cache: 'no-store' }),
      ])
      if (rVisita.ok) {
        const corpo = (await rVisita.json()) as { visita?: Visita }
        setVisita(corpo.visita ?? null)
      }
      if (!rPermissoes.ok) {
        const corpo = (await rPermissoes.json().catch(() => ({}))) as { erro?: string }
        throw new Error(corpo.erro ?? 'Você não pode compartilhar este laudo.')
      }
      const corpoPermissoes = (await rPermissoes.json()) as { permissoes?: Permissao[] }
      setPermissoes(Array.isArray(corpoPermissoes.permissoes) ? corpoPermissoes.permissoes : [])
      if (rMembros.ok) {
        const corpoMembros = (await rMembros.json()) as { membros?: Membro[] }
        setMembros(Array.isArray(corpoMembros.membros) ? corpoMembros.membros : [])
      }
      if (rConta.ok) {
        const conta = (await rConta.json()) as { email?: string }
        setEmailAtual((conta.email || '').toLowerCase())
      }
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar as permissões.')
    } finally {
      setCarregando(false)
    }
  }, [visitaId])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const candidatos = useMemo(
    () =>
      membros.filter(
        (membro) =>
          membro.statusMembro === 'ativo' &&
          membro.email.toLowerCase() !== emailAtual &&
          !permissoes.some((permissao) => permissao.usuarioId === membro.id),
      ),
    [membros, permissoes, emailAtual],
  )

  async function conceder(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!escolhido || ocupado) return
    setOcupado(true)
    setErro(null)
    setMensagem(null)
    try {
      const resposta = await fetch(
        `/api/v1/visitas/${encodeURIComponent(visitaId)}/permissoes`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ usuarioId: escolhido, nivel }),
        },
      )
      const corpo = (await resposta.json().catch(() => ({}))) as {
        permissao?: Permissao
        erro?: string
      }
      if (!resposta.ok || !corpo.permissao) {
        throw new Error(corpo.erro ?? 'Não foi possível conceder o acesso.')
      }
      setPermissoes((atuais) => {
        const sem = atuais.filter((item) => item.usuarioId !== corpo.permissao!.usuarioId)
        return [...sem, corpo.permissao!].sort((a, b) => a.email.localeCompare(b.email))
      })
      setMensagem(`Acesso concedido para ${corpo.permissao.email}.`)
      setEscolhido('')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível conceder o acesso.')
    } finally {
      setOcupado(false)
    }
  }

  async function remover(usuarioId: string) {
    if (ocupado) return
    setOcupado(true)
    setErro(null)
    setMensagem(null)
    try {
      const resposta = await fetch(
        `/api/v1/visitas/${encodeURIComponent(visitaId)}/permissoes/${encodeURIComponent(usuarioId)}`,
        { method: 'DELETE' },
      )
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível remover o acesso.')
      setPermissoes((atuais) => atuais.filter((item) => item.usuarioId !== usuarioId))
      setMensagem('Acesso removido.')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível remover o acesso.')
    } finally {
      setOcupado(false)
    }
  }

  const titulo = visita?.dados.cliente?.trim() || visita?.dados.tipo?.trim() || 'Laudo'

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Permissões do documento</p>
          <h1>Compartilhar laudo</h1>
          <p>{titulo} · conceda acesso individual a membros ativos da sua organização.</p>
        </div>
        <div className="product-actions">
          <Link href={`/laudos/${visitaId}`} className="product-button">Voltar ao laudo</Link>
        </div>
      </header>

      {erro && (
        <p className="product-disabled-note" role="alert">{erro}</p>
      )}
      {mensagem && (
        <div className="product-notice" role="status">
          <span className="product-notice-icon"><Icon name="check-circle" size={17} /></span>
          <div><strong>{mensagem}</strong></div>
        </div>
      )}

      {carregando ? (
        <section className="product-card" aria-busy="true"><p>Carregando permissões…</p></section>
      ) : (
        <>
          <section className="product-card">
            <div className="product-section-heading">
              <div>
                <h2>Conceder acesso</h2>
                <p>Escolha um membro ativo da organização e o nível de acesso ao laudo.</p>
              </div>
              <span className="product-status product-status-muted">Acesso privado</span>
            </div>
            {membros.length === 0 ? (
              <p className="product-help">Não foi possível carregar os membros da organização.</p>
            ) : candidatos.length === 0 ? (
              <p className="product-help">Todos os membros ativos já têm acesso individual a este laudo.</p>
            ) : (
              <form className="product-form-grid" onSubmit={(evento) => void conceder(evento)}>
                <div className="product-field">
                  <label htmlFor="share-membro">Membro da organização</label>
                  <select
                    id="share-membro"
                    className="product-select"
                    value={escolhido}
                    onChange={(evento) => setEscolhido(evento.target.value)}
                    required
                  >
                    <option value="">Selecione…</option>
                    {candidatos.map((membro) => (
                      <option key={membro.id} value={membro.id}>
                        {membro.nome} · {membro.email}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="product-field">
                  <label htmlFor="share-nivel">Nível de acesso</label>
                  <select
                    id="share-nivel"
                    className="product-select"
                    value={nivel}
                    onChange={(evento) => setNivel(evento.target.value as 'leitura' | 'edicao')}
                  >
                    <option value="leitura">Leitura</option>
                    <option value="edicao">Leitura e edição</option>
                  </select>
                </div>
                <div className="product-field product-field-full">
                  <button
                    type="submit"
                    className="product-button product-button-primary"
                    disabled={ocupado || !escolhido}
                  >
                    <Icon name="plus" size={16} /> {ocupado ? 'Salvando…' : 'Conceder acesso'}
                  </button>
                </div>
              </form>
            )}
            <p className="product-help">
              Proprietários e administradores da organização já acessam todos os laudos. As
              concessões valem só para membros ativos da mesma organização.
            </p>
          </section>

          <section className="product-card">
            <div className="product-section-heading">
              <div>
                <h2>Quem tem acesso</h2>
                <p>Permissões individuais registradas neste laudo.</p>
              </div>
              <span className="product-status product-status-muted">{permissoes.length} pessoa(s)</span>
            </div>
            {permissoes.length === 0 ? (
              <p className="product-help">Nenhuma permissão individual concedida até agora.</p>
            ) : (
              permissoes.map((permissao) => (
                <div className="product-security-row" key={permissao.usuarioId}>
                  <div className="product-security-copy">
                    <span className="product-avatar"><Icon name="user-round" size={16} /></span>
                    <div>
                      <strong>{permissao.nome}</strong>
                      <p>{permissao.email} · {NIVEL_ROTULO[permissao.nivel]} · desde {formatarData(permissao.criadoEm)}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="product-button"
                    disabled={ocupado}
                    onClick={() => void remover(permissao.usuarioId)}
                  >
                    Remover
                  </button>
                </div>
              ))
            )}
          </section>
        </>
      )}
    </main>
  )
}

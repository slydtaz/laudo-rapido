'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import Icon from '@/components/Icon'
import { PAPEL_ROTULO, useOrganizacao, type PapelOrganizacao } from './OrganizacaoShell'

type Membro = {
  id: string
  nome: string
  email: string
  papel: PapelOrganizacao
  prioridade: 'alta' | 'media' | 'baixa'
  statusMembro: 'ativo' | 'suspenso' | 'convidado'
}

type Visita = {
  id: string
  status: 'rascunho' | 'sincronizada' | 'entregue'
  dados?: { cliente?: string; tipo?: string }
}

type Pasta = { id: string; nome: string; escopo: 'pessoal' | 'equipe' }

type Dados = {
  membros: Membro[]
  visitas: Visita[]
  pastas: Pasta[]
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

async function buscar<T>(url: string): Promise<T> {
  const resposta = await fetch(url)
  if (!resposta.ok) throw new Error(`Falha ao carregar ${url}`)
  return (await resposta.json()) as T
}

export default function OrganizacaoVisaoGeral() {
  const { nome, papel, usuarioNome } = useOrganizacao()
  const [dados, setDados] = useState<Dados | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [falhou, setFalhou] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setFalhou(false)
    try {
      const [membros, visitas, pastas] = await Promise.all([
        buscar<{ membros: Membro[] }>('/api/v1/organizacao/membros'),
        buscar<{ visitas: Visita[] }>('/api/v1/visitas'),
        buscar<{ pastas: Pasta[] }>('/api/v1/pastas'),
      ])
      setDados({
        membros: Array.isArray(membros.membros) ? membros.membros : [],
        visitas: Array.isArray(visitas.visitas) ? visitas.visitas : [],
        pastas: Array.isArray(pastas.pastas) ? pastas.pastas : [],
      })
    } catch {
      setFalhou(true)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const membros = dados?.membros ?? []
  const visitas = dados?.visitas ?? []
  const pastas = dados?.pastas ?? []
  const ativos = membros.filter((membro) => membro.statusMembro === 'ativo').length
  const entregues = visitas.filter((visita) => visita.status === 'entregue').length
  const rascunhos = visitas.filter((visita) => visita.status === 'rascunho').length
  const sincronizados = visitas.filter((visita) => visita.status === 'sincronizada').length

  return (
    <>
      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="info" size={17} /></span>
        <div>
          <strong>Olá, {usuarioNome.split(' ')[0]}.</strong>
          <p>
            Esta é a visão da organização <strong>{nome}</strong>. Seu papel é{' '}
            <strong>{PAPEL_ROTULO[papel]}</strong>; pertencer à organização não concede acesso
            automático a todos os laudos.
          </p>
        </div>
      </aside>

      {carregando ? (
        <section className="org-skeleton" role="status" aria-busy="true" aria-label="Carregando organização">
          <div className="skeleton org-skeleton-linha" />
          <div className="skeleton org-skeleton-linha" />
          <div className="skeleton org-skeleton-bloco" />
        </section>
      ) : falhou ? (
        <section className="product-card" role="alert">
          <div className="product-section-heading">
            <div>
              <h2>Não foi possível carregar a visão geral</h2>
              <p>Os dados da organização continuam no servidor. Tente novamente.</p>
            </div>
            <button type="button" className="product-button" onClick={() => void carregar()}>
              Tentar novamente
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="product-stats" aria-label="Resumo da organização">
            <div className="product-stat"><strong>{String(membros.length).padStart(2, '0')}</strong><span>Pessoas</span></div>
            <div className="product-stat"><strong>{String(ativos).padStart(2, '0')}</strong><span>Ativas</span></div>
            <div className="product-stat"><strong>{String(visitas.length).padStart(2, '0')}</strong><span>Laudos</span></div>
            <div className="product-stat"><strong>{String(entregues).padStart(2, '0')}</strong><span>Entregues</span></div>
          </section>

          <div className="org-grade">
            <section className="product-card">
              <div className="product-section-heading">
                <div>
                  <h2>Fila de trabalho</h2>
                  <p>Laudos por etapa do fluxo atual de visitas.</p>
                </div>
                <Link href="/visitas" className="product-inline-link">Abrir histórico</Link>
              </div>
              <div className="org-fila">
                <Link href="/visitas" className="org-fila-item">
                  <span className="org-fila-icone"><Icon name="pencil" size={17} /></span>
                  <span><strong>{rascunhos}</strong><small>Rascunhos editáveis</small></span>
                  <Icon name="arrow-right" size={15} />
                </Link>
                <Link href="/visitas" className="org-fila-item">
                  <span className="org-fila-icone"><Icon name="refresh-cw" size={17} /></span>
                  <span><strong>{sincronizados}</strong><small>Sincronizados</small></span>
                  <Icon name="arrow-right" size={15} />
                </Link>
                <Link href="/visitas" className="org-fila-item">
                  <span className="org-fila-icone"><Icon name="check-circle" size={17} /></span>
                  <span><strong>{entregues}</strong><small>Entregues somente leitura</small></span>
                  <Icon name="arrow-right" size={15} />
                </Link>
              </div>
              <p className="product-help">
                {pastas.length > 0
                  ? `${pastas.length} pasta(s) organizam os laudos entre escopo pessoal e de equipe.`
                  : 'Crie pastas no histórico para separar clientes, unidades e períodos.'}
              </p>
            </section>

            <section className="product-card">
              <div className="product-section-heading">
                <div>
                  <h2>Pessoas</h2>
                  <p>Quem participa deste espaço e com qual papel.</p>
                </div>
                <Link href="/organizacao/pessoas" className="product-inline-link">Ver todas</Link>
              </div>
              {membros.length === 0 ? (
                <div className="product-disabled-note">Nenhuma pessoa cadastrada nesta organização.</div>
              ) : (
                <div className="org-pessoas-preview">
                  {membros.slice(0, 4).map((membro) => (
                    <div className="org-pessoa-preview" key={membro.id}>
                      <span className="product-avatar">{iniciais(membro.nome)}</span>
                      <span className="org-pessoa-copia">
                        <strong>{membro.nome}</strong>
                        <small>{PAPEL_ROTULO[membro.papel]}</small>
                      </span>
                      <span className={membro.statusMembro === 'ativo' ? 'product-status' : 'product-status product-status-muted'}>
                        {membro.statusMembro === 'ativo' ? 'Ativo' : membro.statusMembro === 'suspenso' ? 'Suspenso' : 'Convidado'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="product-card">
            <div className="product-section-heading">
              <div>
                <h2>Atalhos da organização</h2>
                <p>Cada área tem uma responsabilidade distinta.</p>
              </div>
            </div>
            <div className="org-atalhos">
              <Link href="/organizacao/pessoas" className="org-atalho">
                <span className="product-card-icon"><Icon name="users" size={18} /></span>
                <span><strong>Pessoas</strong><small>Papéis, prioridades e status</small></span>
              </Link>
              <Link href="/organizacao/convites" className="org-atalho">
                <span className="product-card-icon"><Icon name="user-plus" size={18} /></span>
                <span><strong>Convites</strong><small>Entrada por link, código ou e-mail</small></span>
              </Link>
              <Link href="/organizacao/papeis" className="org-atalho">
                <span className="product-card-icon"><Icon name="shield-check" size={18} /></span>
                <span><strong>Papéis</strong><small>O que cada pessoa pode fazer</small></span>
              </Link>
              <Link href="/organizacao/atividade" className="org-atalho">
                <span className="product-card-icon"><Icon name="clock-3" size={18} /></span>
                <span><strong>Atividade</strong><small>Eventos e auditoria</small></span>
              </Link>
              <Link href="/organizacao/configuracoes" className="org-atalho">
                <span className="product-card-icon"><Icon name="sliders-horizontal" size={18} /></span>
                <span><strong>Ajustes</strong><small>Presets e políticas iniciais</small></span>
              </Link>
              <Link href="/organizacoes" className="org-atalho">
                <span className="product-card-icon"><Icon name="layers-3" size={18} /></span>
                <span><strong>Organizações</strong><small>Contexto ativo e participação</small></span>
              </Link>
            </div>
          </section>
        </>
      )}
    </>
  )
}

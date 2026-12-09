'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import Icon from '@/components/Icon'
import { PAPEL_ROTULO, type PapelOrganizacao } from '@/components/organizacao/OrganizacaoShell'

type Membro = {
  id: string
  nome: string
  email: string
  papel: PapelOrganizacao
  statusMembro: 'ativo' | 'suspenso' | 'convidado'
}

type Perfil = { nome: string; empresa: string; email: string }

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
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [membros, setMembros] = useState<Membro[]>([])
  const [carregando, setCarregando] = useState(true)
  const [falhou, setFalhou] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setFalhou(false)
    try {
      const [respostaPerfil, respostaMembros] = await Promise.all([
        fetch('/api/v1/conta'),
        fetch('/api/v1/organizacao/membros'),
      ])
      if (!respostaPerfil.ok || !respostaMembros.ok) throw new Error('organizações indisponíveis')
      const corpoPerfil = (await respostaPerfil.json()) as Partial<Perfil>
      const corpoMembros = (await respostaMembros.json()) as { membros?: Membro[] }
      setPerfil({
        nome: typeof corpoPerfil.nome === 'string' ? corpoPerfil.nome : '',
        empresa: typeof corpoPerfil.empresa === 'string' ? corpoPerfil.empresa : '',
        email: typeof corpoPerfil.email === 'string' ? corpoPerfil.email : '',
      })
      setMembros(Array.isArray(corpoMembros.membros) ? corpoMembros.membros : [])
    } catch {
      setFalhou(true)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const eu = perfil ? membros.find((membro) => membro.email === perfil.email) : undefined
  const papel = eu?.papel ?? 'leitor'
  const ativos = membros.filter((membro) => membro.statusMembro === 'ativo').length

  return (
    <main className="product-page org-central">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Conta e organizações</p>
          <h1>Organizações</h1>
          <p>
            Cada organização é um espaço isolado de pessoas, laudos e pastas. Nesta versão, sua conta
            participa de uma organização por vez.
          </p>
        </div>
        <div className="product-actions">
          <Link href="/organizacao" className="product-button">
            <Icon name="arrow-right" size={16} /> Voltar à organização
          </Link>
          <button
            type="button"
            className="product-button product-button-primary"
            disabled
            title="Criar organização será habilitado com o backend de memberships multi-organização."
          >
            <Icon name="plus" size={16} /> Criar organização
          </button>
        </div>
      </header>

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
            <div className="product-stat"><strong>01</strong><span>Organização ativa</span></div>
            <div className="product-stat"><strong>{String(membros.length).padStart(2, '0')}</strong><span>Pessoas</span></div>
            <div className="product-stat"><strong>{String(ativos).padStart(2, '0')}</strong><span>Vínculos ativos</span></div>
          </section>

          <section className="product-card org-central-ativa">
            <div className="org-central-identidade">
              <span className="org-avatar" aria-hidden="true">{iniciais(perfil?.empresa ?? '')}</span>
              <div>
                <p className="product-eyebrow">Organização ativa</p>
                <h2>{perfil?.empresa || 'Organização'}</h2>
                <p>
                  Você é <strong>{PAPEL_ROTULO[papel]}</strong> · {perfil?.email || 'sessão atual'}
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

          <div className="org-config-grade">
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
                    <small>Laudos, pastas e pessoas são filtrados pelo tenant da sessão.</small>
                  </span>
                </li>
                <li>
                  <span className="org-passo-numero">3</span>
                  <span>
                    <strong>Troca explícita</strong>
                    <small>A organização ativa aparecerá no seletor da sidebar e no cabeçalho mobile.</small>
                  </span>
                </li>
              </ol>
            </section>

            <section className="product-card">
              <div className="product-section-heading">
                <div>
                  <h2>Outras participações</h2>
                  <p>Organizações além da ativa.</p>
                </div>
                <span className="product-status product-status-muted">0</span>
              </div>
              <div className="org-vazio org-vazio-compacto">
                <span className="org-vazio-icone"><Icon name="layers-3" size={20} /></span>
                <strong>Uma organização por conta</strong>
                <p>
                  O backend atual guarda um único vínculo por usuário. Multi-organização, convite
                  aceito e troca de contexto entram na próxima fatia.
                </p>
              </div>
              <div className="product-disabled-note">
                “Criar organização” e “Sair” estão desabilitados de propósito: sem a tabela de
                memberships, qualquer ação seria apenas visual.
              </div>
            </section>
          </div>
        </>
      )}

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="shield-check" size={17} /></span>
        <div>
          <strong>O seletor não troca dados sozinho</strong>
          <p>
            Enquanto só existe um vínculo, o seletor mostra a organização ativa e leva às áreas reais.
            Ele não finge uma troca que o servidor ainda não sabe validar.
          </p>
        </div>
      </aside>
    </main>
  )
}

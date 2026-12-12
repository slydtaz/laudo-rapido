'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon, { type IconName } from '@/components/Icon'
import { useOrganizacao } from './OrganizacaoShell'

type Filtro = 'tudo' | 'pessoas' | 'laudos'

type EventoApi = {
  id: string
  tipo: string
  titulo: string
  detalhe: string | null
  atorId: string | null
  entidadeId: string | null
  criadoEm: string
}

type Evento = {
  id: string
  tipo: 'pessoa' | 'laudo'
  titulo: string
  detalhe: string
  data: string
  icone: IconName
  href?: string
}

function formatarData(valor: string): string {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return 'Data indisponível'
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function mapearEvento(evento: EventoApi): Evento {
  const pessoa = evento.tipo.startsWith('convite') || evento.tipo.startsWith('membro')
  const permissao = evento.tipo.startsWith('permissao')

  return {
    id: evento.id,
    tipo: pessoa ? 'pessoa' : 'laudo',
    titulo: evento.titulo,
    detalhe: evento.detalhe ?? evento.tipo,
    data: evento.criadoEm,
    icone: pessoa ? 'user-plus' : permissao ? 'shield-check' : 'file-text',
    href: pessoa
      ? evento.tipo.startsWith('convite')
        ? '/organizacao/convites'
        : '/organizacao/pessoas'
      : '/visitas',
  }
}

export default function OrganizacaoAtividade() {
  const { nome } = useOrganizacao()
  const [eventos, setEventos] = useState<Evento[]>([])
  const [filtro, setFiltro] = useState<Filtro>('tudo')
  const [carregando, setCarregando] = useState(true)
  const [falhou, setFalhou] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setFalhou(false)
    try {
      const resposta = await fetch('/api/v1/organizacao/atividade?limite=120')
      if (!resposta.ok) throw new Error('atividade indisponível')
      const corpo = (await resposta.json()) as { eventos?: EventoApi[] }
      setEventos(
        Array.isArray(corpo.eventos) ? corpo.eventos.map(mapearEvento) : [],
      )
    } catch {
      setFalhou(true)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const visiveis = useMemo(() => {
    if (filtro === 'tudo') return eventos
    const tipo = filtro === 'pessoas' ? 'pessoa' : 'laudo'
    return eventos.filter((evento) => evento.tipo === tipo)
  }, [eventos, filtro])

  return (
    <>
      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Atividade de {nome}</h2>
            <p>
              Trilha append-only de convites, entradas, laudos e concessões registrados pelo
              servidor.
            </p>
          </div>
          <button type="button" className="product-button" onClick={() => void carregar()} disabled={carregando}>
            <Icon name="refresh-cw" size={16} />
            {carregando ? 'Atualizando…' : 'Atualizar'}
          </button>
        </div>

        <AbasAnimadas
          ariaLabel="Filtrar atividade"
          ativo={filtro}
          aoSelecionar={(id) => setFiltro(id as Filtro)}
          itens={[
            { id: 'tudo', label: 'Tudo' },
            { id: 'pessoas', label: 'Pessoas' },
            { id: 'laudos', label: 'Laudos' },
          ]}
        />
      </section>

      <section className="product-card">
        {carregando ? (
          <div className="org-skeleton" role="status" aria-busy="true" aria-label="Carregando atividade">
            <div className="skeleton org-skeleton-linha" />
            <div className="skeleton org-skeleton-linha" />
            <div className="skeleton org-skeleton-linha" />
          </div>
        ) : falhou ? (
          <div className="org-vazio" role="alert">
            <span className="org-vazio-icone"><Icon name="wifi-off" size={22} /></span>
            <strong>Não foi possível carregar a atividade</strong>
            <p>Os registros continuam no servidor. Tente novamente.</p>
            <button type="button" className="product-button" onClick={() => void carregar()}>
              Tentar novamente
            </button>
          </div>
        ) : visiveis.length === 0 ? (
          <div className="org-vazio">
            <span className="org-vazio-icone"><Icon name="clock-3" size={22} /></span>
            <strong>Nenhum evento neste filtro</strong>
            <p>
              Quando alguém entrar na organização ou um laudo for criado, o evento aparece aqui com
              data, autor e origem.
            </p>
          </div>
        ) : (
          <ol className="org-atividade">
            {visiveis.map((evento) => (
              <li key={evento.id}>
                <span className="org-atividade-icone"><Icon name={evento.icone} size={17} /></span>
                <span className="org-atividade-copia">
                  <strong>{evento.titulo}</strong>
                  <small>{evento.detalhe}</small>
                </span>
                <time dateTime={evento.data}>{formatarData(evento.data)}</time>
                {evento.href && (
                  <Link href={evento.href} className="product-icon-button" aria-label={`Abrir ${evento.titulo}`}>
                    <Icon name="arrow-right" size={16} />
                  </Link>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="info" size={17} /></span>
        <div>
          <strong>Trilha da organização</strong>
          <p>
            Os eventos são gravados pelo servidor e não podem ser editados pela interface. A
            exclusão de uma organização remove os eventos junto com os demais dados do espaço.
          </p>
        </div>
      </aside>
    </>
  )
}

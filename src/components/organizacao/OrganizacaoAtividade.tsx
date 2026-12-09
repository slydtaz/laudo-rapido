'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon, { type IconName } from '@/components/Icon'
import { PAPEL_ROTULO, useOrganizacao, type PapelOrganizacao } from './OrganizacaoShell'

type Filtro = 'tudo' | 'pessoas' | 'laudos'

type Membro = {
  id: string
  nome: string
  email: string
  papel: PapelOrganizacao
  criadoEm: string | null
}

type Visita = {
  id: string
  status: 'rascunho' | 'sincronizada' | 'entregue'
  dados?: { cliente?: string; tipo?: string }
  capturadoEm?: string
  criadoEm?: string | null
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

const STATUS_LAUDO: Record<Visita['status'], string> = {
  rascunho: 'Rascunho editável',
  sincronizada: 'Sincronizado',
  entregue: 'Entregue somente leitura',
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

function eventosDe(membros: Membro[], visitas: Visita[]): Evento[] {
  const eventos: Evento[] = []

  for (const membro of membros) {
    if (!membro.criadoEm) continue
    eventos.push({
      id: `pessoa-${membro.id}`,
      tipo: 'pessoa',
      titulo: `${membro.nome} entrou na organização`,
      detalhe: `Papel inicial: ${PAPEL_ROTULO[membro.papel]}`,
      data: membro.criadoEm,
      icone: 'user-plus',
      href: '/organizacao/pessoas',
    })
  }

  for (const visita of visitas) {
    const data = visita.criadoEm || visita.capturadoEm
    if (!data) continue
    const cliente = visita.dados?.cliente?.trim() || 'Cliente não informado'
    const tipo = visita.dados?.tipo?.trim() || 'Visita técnica'
    eventos.push({
      id: `laudo-${visita.id}`,
      tipo: 'laudo',
      titulo: `Laudo de ${cliente}`,
      detalhe: `${tipo} · ${STATUS_LAUDO[visita.status]}`,
      data,
      icone: 'file-text',
      href: '/visitas',
    })
  }

  return eventos.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())
}

export default function OrganizacaoAtividade() {
  const { nome } = useOrganizacao()
  const [membros, setMembros] = useState<Membro[]>([])
  const [visitas, setVisitas] = useState<Visita[]>([])
  const [filtro, setFiltro] = useState<Filtro>('tudo')
  const [carregando, setCarregando] = useState(true)
  const [falhou, setFalhou] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setFalhou(false)
    try {
      const [respostaMembros, respostaVisitas] = await Promise.all([
        fetch('/api/v1/organizacao/membros'),
        fetch('/api/v1/visitas'),
      ])
      if (!respostaMembros.ok || !respostaVisitas.ok) throw new Error('atividade indisponível')
      const corpoMembros = (await respostaMembros.json()) as { membros?: Membro[] }
      const corpoVisitas = (await respostaVisitas.json()) as { visitas?: Visita[] }
      setMembros(Array.isArray(corpoMembros.membros) ? corpoMembros.membros : [])
      setVisitas(Array.isArray(corpoVisitas.visitas) ? corpoVisitas.visitas : [])
    } catch {
      setFalhou(true)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const eventos = useMemo(() => eventosDe(membros, visitas), [membros, visitas])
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
              Eventos derivados dos registros atuais: entrada de pessoas e criação de laudos. A
              trilha de auditoria completa entra com o backend de eventos.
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
          <strong>Isto não é a auditoria completa</strong>
          <p>
            A lista acima é montada a partir de campos que já existem. Quem alterou papel, suspendeu
            acesso ou editou um laudo ainda não fica registrado; isso exige a tabela de eventos e
            entra na próxima fatia do backend.
          </p>
        </div>
      </aside>
    </>
  )
}

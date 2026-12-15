'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon from '@/components/Icon'

type Recebido = {
  visitaId: string
  titulo: string
  tipo: string
  status: string
  token: string | null
  nivel: 'leitura' | 'edicao'
  dono: string
  compartilhadoEm: string | null
}

type Enviado = {
  visitaId: string
  titulo: string
  tipo: string
  status: string
  token: string | null
  permissoes: Array<{
    nome: string
    email: string
    nivel: 'leitura' | 'edicao'
    criadoEm: string | null
  }>
  compartilhadoEm: string | null
}

const STATUS_ROTULO: Record<string, string> = {
  rascunho: 'Rascunho',
  sincronizada: 'Sincronizada',
  entregue: 'Entregue',
}

function formatarData(iso: string | null): string {
  if (!iso) return '—'
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return '—'
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function CompartilhadosLista() {
  const [aba, setAba] = useState<'recebidos' | 'enviados'>('recebidos')
  const [recebidos, setRecebidos] = useState<Recebido[]>([])
  const [enviados, setEnviados] = useState<Enviado[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      const resposta = await fetch('/api/v1/compartilhados', { cache: 'no-store' })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        recebidos?: Recebido[]
        enviados?: Enviado[]
        erro?: string
      }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível carregar os compartilhamentos.')
      setRecebidos(Array.isArray(corpo.recebidos) ? corpo.recebidos : [])
      setEnviados(Array.isArray(corpo.enviados) ? corpo.enviados : [])
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar os compartilhamentos.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Área de trabalho</p>
          <h1>Compartilhados</h1>
          <p>Laudos que outras pessoas compartilharam com você e os que você compartilhou.</p>
        </div>
        <div className="product-actions">
          <Link href="/visitas" className="product-button">Todos os laudos</Link>
        </div>
      </header>

      <AbasAnimadas
        ariaLabel="Compartilhamentos"
        ativo={aba}
        aoSelecionar={(id) => setAba(id as 'recebidos' | 'enviados')}
        itens={[
          { id: 'recebidos', label: 'Compartilhados comigo' },
          { id: 'enviados', label: 'Compartilhados por mim' },
        ]}
      />

      {erro && <p className="product-disabled-note" role="alert">{erro}</p>}

      {carregando ? (
        <section className="product-card" aria-busy="true"><p>Carregando compartilhamentos…</p></section>
      ) : aba === 'recebidos' ? (
        recebidos.length === 0 ? (
          <section className="product-card">
            <p className="product-help">Nenhum laudo foi compartilhado individualmente com você.</p>
          </section>
        ) : (
          <section className="product-list" aria-label="Laudos compartilhados comigo">
            {recebidos.map((item) => (
              <Link className="product-report-row" href={`/laudos/${item.visitaId}`} key={item.visitaId}>
                <div className="product-report-main">
                  <span className="product-report-icon"><Icon name="file-check" size={19} /></span>
                  <div>
                    <h2>{item.titulo}</h2>
                    <p>{item.tipo || 'Visita'} · compartilhado por {item.dono}</p>
                    <div className="product-report-meta">
                      <span>{STATUS_ROTULO[item.status] ?? item.status}</span>
                      <span>{item.nivel === 'edicao' ? 'Leitura e edição' : 'Leitura'}</span>
                      <span>{formatarData(item.compartilhadoEm)}</span>
                    </div>
                  </div>
                </div>
                <span className="product-status">Disponível</span>
              </Link>
            ))}
          </section>
        )
      ) : enviados.length === 0 ? (
        <section className="product-card">
          <p className="product-help">Você ainda não compartilhou acesso individual a nenhum laudo.</p>
        </section>
      ) : (
        <section className="product-list" aria-label="Laudos compartilhados por mim">
          {enviados.map((item) => (
            <article className="product-report-row" key={item.visitaId}>
              <div className="product-report-main">
                <span className="product-report-icon"><Icon name="file-check" size={19} /></span>
                <div>
                  <h2>{item.titulo}</h2>
                  <p>{item.tipo || 'Visita'}</p>
                  <div className="product-report-meta">
                    <span>{STATUS_ROTULO[item.status] ?? item.status}</span>
                    {item.permissoes.map((permissao) => (
                      <span key={permissao.email}>
                        {permissao.email} · {permissao.nivel === 'edicao' ? 'edição' : 'leitura'}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="product-actions">
                <Link className="product-button" href={`/laudos/${item.visitaId}`}>Abrir</Link>
                <Link className="product-button" href={`/laudos/${item.visitaId}/compartilhar`}>
                  Gerenciar <Icon name="arrow-right" size={14} />
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  )
}

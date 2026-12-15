'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import Icon from '@/components/Icon'

type CampoExtra = {
  id: number
  rotulo: string
  tipo: string
  valor: string | number | boolean | null
}

type VisitaDetalhe = {
  id: string
  status: string
  token: string | null
  dados: {
    cliente?: string
    tipo?: string
    observacoes?: string
    camposExtras?: CampoExtra[]
  }
  capturadoEm: string
  criadoEm: string | null
}

function formatarValorExtra(campo: CampoExtra): string {
  if (campo.valor === null || campo.valor === undefined) return '—'
  if (typeof campo.valor === 'boolean') return campo.valor ? 'Sim' : 'Não'
  if (typeof campo.valor === 'string') return campo.valor.trim() || '—'
  return String(campo.valor)
}

type RespostaVisita = {
  visita: VisitaDetalhe
  fotos: Array<{ id: string; capturadoEm: string }>
  temAssinatura: boolean
}

const STATUS_ROTULO: Record<string, string> = {
  rascunho: 'Rascunho',
  sincronizada: 'Sincronizada',
  entregue: 'Entregue',
}

function formatarDataHora(iso: string | null): string {
  if (!iso) return '—'
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return '—'
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function LaudoDetalhe({ id }: { id: string }) {
  const [dados, setDados] = useState<RespostaVisita | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      const resposta = await fetch(`/api/v1/visitas/${encodeURIComponent(id)}`, {
        cache: 'no-store',
      })
      const corpo = (await resposta.json().catch(() => ({}))) as RespostaVisita & { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Laudo não encontrado.')
      setDados(corpo)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Laudo não encontrado.')
    } finally {
      setCarregando(false)
    }
  }, [id])

  useEffect(() => {
    void carregar()
  }, [carregar])

  if (carregando) {
    return (
      <main className="product-page">
        <section className="product-card" aria-busy="true"><p>Carregando laudo…</p></section>
      </main>
    )
  }

  if (erro || !dados) {
    return (
      <main className="product-page">
        <header className="product-page-header">
          <div>
            <p className="product-eyebrow">Laudo</p>
            <h1>Laudo não encontrado</h1>
            <p>{erro ?? 'Você não tem acesso a este laudo ou ele não existe.'}</p>
          </div>
          <div className="product-actions">
            <Link href="/visitas" className="product-button">Todos os laudos</Link>
          </div>
        </header>
      </main>
    )
  }

  const { visita, fotos, temAssinatura } = dados
  const cliente = visita.dados.cliente?.trim() || 'Sem cliente informado'
  const tipo = visita.dados.tipo?.trim() || 'Visita'
  const status = STATUS_ROTULO[visita.status] ?? visita.status
  const camposExtras = Array.isArray(visita.dados.camposExtras) ? visita.dados.camposExtras : []

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Laudo · {status}</p>
          <h1>{cliente}</h1>
          <p>{tipo} · registrado em {formatarDataHora(visita.capturadoEm)}</p>
        </div>
        <div className="product-actions">
          <Link href="/visitas" className="product-button">Todos os laudos</Link>
          <Link href={`/laudos/${visita.id}/compartilhar`} className="product-button">
            <Icon name="users" size={16} /> Compartilhar
          </Link>
          <Link href={`/laudos/anexos?visita=${visita.id}`} className="product-button">
            <Icon name="paperclip" size={16} /> Anexos
          </Link>
          <a
            href={`/api/v1/visitas/${visita.id}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="product-button product-button-primary"
          >
            <Icon name="download" size={16} /> Exportar PDF
          </a>
        </div>
      </header>

      <div className="product-reader-layout">
        <div className="product-reader-content">
          <section className="product-reader-section">
            <h2>Identificação</h2>
            <p><strong>Cliente:</strong> {cliente}</p>
            <p><strong>Tipo de visita:</strong> {tipo}</p>
            <p><strong>Data do registro:</strong> {formatarDataHora(visita.capturadoEm)}</p>
            <p><strong>Status:</strong> {status}</p>
          </section>
          {camposExtras.length > 0 && (
            <section className="product-reader-section">
              <h2>Informações do modelo</h2>
              {camposExtras.map((campo, indice) =>
                campo.tipo === 'secao' ? (
                  <h3 key={`secao-${indice}`} style={{ marginTop: 14, marginBottom: 4 }}>
                    {campo.rotulo}
                  </h3>
                ) : (
                  <p key={`campo-${indice}`}>
                    <strong>{campo.rotulo}:</strong> {formatarValorExtra(campo)}
                  </p>
                ),
              )}
            </section>
          )}
          <section className="product-reader-section">
            <h2>Observações</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>
              {visita.dados.observacoes?.trim() || 'Nenhuma observação registrada.'}
            </p>
          </section>
        </div>

        <aside className="product-reader-content">
          <section className="product-reader-section">
            <h2>Documento</h2>
            <p>ID: <code>{visita.id}</code></p>
            <p>Criado em: {formatarDataHora(visita.criadoEm)}</p>
            {visita.token && (
              <p style={{ marginTop: 10 }}>
                <a
                  className="product-inline-link"
                  href={`/o/${visita.token}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Icon name="external-link" size={14} /> Abrir link público
                </a>
              </p>
            )}
          </section>
          <section className="product-reader-section">
            <div className="product-section-heading">
              <h2>Arquivos</h2>
              <Link href={`/laudos/anexos?visita=${visita.id}`} className="product-inline-link">
                Gerenciar
              </Link>
            </div>
            <p><strong>Fotos:</strong> {fotos.length} anexada(s)</p>
            {fotos.slice(0, 6).map((foto) => (
              <div className="product-attachment" key={foto.id} style={{ marginTop: 8 }}>
                <Icon name="image" size={19} />
                <div>
                  <strong>Foto {foto.id.slice(0, 8)}</strong>
                  <small>{formatarDataHora(foto.capturadoEm)}</small>
                </div>
              </div>
            ))}
            <p style={{ marginTop: 10 }}>
              <strong>Assinatura:</strong> {temAssinatura ? 'Registrada' : 'Não registrada'}
            </p>
          </section>
        </aside>
      </div>
    </main>
  )
}

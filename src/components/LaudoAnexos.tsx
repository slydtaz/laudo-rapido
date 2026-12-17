'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, type ChangeEvent } from 'react'

import Icon from '@/components/Icon'
import { reduzirFoto } from '@/lib/offline/fotos'

type VisitaResumo = {
  id: string
  status: string
  dados: { cliente?: string; tipo?: string }
  capturadoEm: string
}

type VisitaDetalhe = {
  visita: VisitaResumo
  fotos: Array<{ id: string; capturadoEm: string }>
  temAssinatura: boolean
}

const MIMES = ['image/jpeg', 'image/png', 'image/webp']
const STATUS_ROTULO: Record<string, string> = {
  rascunho: 'Rascunho',
  sincronizada: 'Sincronizada',
  entregue: 'Entregue',
}

function lerDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(String(leitor.result))
    leitor.onerror = () => rejeitar(leitor.error)
    leitor.readAsDataURL(blob)
  })
}

function formatarData(iso: string): string {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return '—'
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export default function LaudoAnexos({ visitaId }: { visitaId: string | null }) {
  const [visitas, setVisitas] = useState<VisitaResumo[]>([])
  const [detalhe, setDetalhe] = useState<VisitaDetalhe | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      if (!visitaId) {
        const resposta = await fetch('/api/v1/visitas', { cache: 'no-store' })
        const corpo = (await resposta.json().catch(() => ({}))) as {
          visitas?: VisitaResumo[]
          erro?: string
        }
        if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível carregar os laudos.')
        setVisitas(Array.isArray(corpo.visitas) ? corpo.visitas : [])
      } else {
        const resposta = await fetch(`/api/v1/visitas/${encodeURIComponent(visitaId)}`, {
          cache: 'no-store',
        })
        const corpo = (await resposta.json().catch(() => ({}))) as VisitaDetalhe & { erro?: string }
        if (!resposta.ok) throw new Error(corpo.erro ?? 'Laudo não encontrado.')
        setDetalhe(corpo)
      }
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar os anexos.')
    } finally {
      setCarregando(false)
    }
  }, [visitaId])

  useEffect(() => {
    setCarregando(true)
    void carregar()
  }, [carregar])

  async function enviarFotos(evento: ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(evento.target.files ?? [])
    evento.target.value = ''
    if (!visitaId || arquivos.length === 0 || enviando) return
    setEnviando(true)
    setErro(null)
    setMensagem(null)
    let enviadas = 0
    const falhas: string[] = []
    for (const arquivo of arquivos) {
      if (!MIMES.includes(arquivo.type)) {
        falhas.push(`${arquivo.name}: formato não aceito (use JPEG, PNG ou WebP).`)
        continue
      }
      try {
        const reduzida = await reduzirFoto(arquivo)
        const dataUrl = await lerDataUrl(reduzida)
        const resposta = await fetch(
          `/api/v1/visitas/${encodeURIComponent(visitaId)}/fotos`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ dataUrl }),
          },
        )
        const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
        if (!resposta.ok) throw new Error(corpo.erro ?? 'Falha ao enviar a foto.')
        enviadas += 1
      } catch (falha) {
        falhas.push(`${arquivo.name}: ${falha instanceof Error ? falha.message : 'falha ao enviar'}`)
      }
    }
    setEnviando(false)
    await carregar()
    if (enviadas > 0) setMensagem(`${enviadas} foto(s) anexada(s) ao laudo.`)
    if (falhas.length > 0) setErro(falhas.join(' '))
  }

  if (!visitaId) {
    return (
      <main className="product-page">
        <header className="product-page-header">
          <div>
            <p className="product-eyebrow">Arquivos do documento</p>
            <h1>Anexos</h1>
            <p>Escolha um laudo para ver e enviar fotos anexadas.</p>
          </div>
          <div className="product-actions">
            <Link href="/visitas" className="product-button">Todos os laudos</Link>
          </div>
        </header>
        {erro && <p className="product-disabled-note" role="alert">{erro}</p>}
        {carregando ? (
          <section className="product-card" aria-busy="true"><p>Carregando laudos…</p></section>
        ) : visitas.length === 0 ? (
          <section className="product-card">
            <p className="product-help">Nenhum laudo disponível para anexar fotos ainda.</p>
          </section>
        ) : (
          <section className="product-list">
            {visitas.map((visita) => (
              <article className="product-report-row" key={visita.id}>
                <div className="product-report-main">
                  <span className="product-report-icon"><Icon name="file-text" size={19} /></span>
                  <div>
                    <h2>{visita.dados.cliente?.trim() || visita.dados.tipo?.trim() || 'Laudo'}</h2>
                    <p>{visita.dados.tipo?.trim() || 'Visita'} · {formatarData(visita.capturadoEm)}</p>
                    <div className="product-report-meta">
                      <span>{STATUS_ROTULO[visita.status] ?? visita.status}</span>
                    </div>
                  </div>
                </div>
                <Link className="product-button" href={`/laudos/anexos?visita=${visita.id}`}>
                  Gerenciar anexos <Icon name="arrow-right" size={14} />
                </Link>
              </article>
            ))}
          </section>
        )}
      </main>
    )
  }

  const titulo = detalhe?.visita.dados.cliente?.trim() || detalhe?.visita.dados.tipo?.trim() || 'Laudo'

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Arquivos do documento</p>
          <h1>Anexos · {titulo}</h1>
          <p>Fotos anexadas ao laudo, armazenadas no bucket privado da organização.</p>
        </div>
        <div className="product-actions">
          <Link href={`/laudos/${visitaId}`} className="product-button">Voltar ao laudo</Link>
          <a
            href={`/api/v1/visitas/${visitaId}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="product-button"
          >
            <Icon name="download" size={16} /> Exportar PDF
          </a>
        </div>
      </header>

      {erro && <p className="product-disabled-note" role="alert">{erro}</p>}
      {mensagem && <div className="product-notice" role="status"><div><strong>{mensagem}</strong></div></div>}

      {carregando ? (
        <section className="product-card" aria-busy="true"><p>Carregando anexos…</p></section>
      ) : !detalhe ? (
        <section className="product-card"><p className="product-help">Laudo não encontrado.</p></section>
      ) : (
        <>
          <section className="product-card">
            <div className="product-section-heading">
              <div>
                <h2>Adicionar fotos</h2>
                <p>JPEG, PNG ou WebP, até 30 fotos por laudo. As imagens são reduzidas antes do envio.</p>
              </div>
              <span className="product-status product-status-muted">{detalhe.fotos.length} foto(s)</span>
            </div>
            <label className="product-upload-zone" htmlFor="report-files">
              <Icon name="upload" size={25} />
              <strong>{enviando ? 'Enviando fotos…' : 'Selecionar fotos'}</strong>
              <span>Escolha uma ou mais imagens para anexar</span>
              <input
                id="report-files"
                aria-label="Selecionar fotos"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={enviando}
                onChange={(evento) => void enviarFotos(evento)}
              />
            </label>
            {detalhe.fotos.length > 0 && (
              <div className="product-list" style={{ marginTop: 14 }}>
                {detalhe.fotos.map((foto, indice) => (
                  <div className="product-attachment" key={foto.id}>
                    <Icon name="image" size={19} />
                    <div>
                      <strong>Foto {indice + 1}</strong>
                      <small>Enviada em {formatarData(foto.capturadoEm)}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}

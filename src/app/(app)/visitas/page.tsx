'use client'

import Link from 'next/link'
import Icon, { type IconName } from '@/components/Icon'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'

import AnuncioPlanoGratuito from '@/components/AnuncioPlanoGratuito'
import Skeleton from '@/components/Skeleton'
import { useToast } from '@/components/ToastProvider'
import { usePreferencias } from '@/components/ProvedorPreferencias'
import type { Idioma } from '@/lib/config/preferencias'
import { useT, type Tradutor } from '@/lib/i18n/useT'
import { executarOtimista } from '@/lib/ui/acao-otimista'
import { enfileirarAcao } from '@/lib/fila/acoes'
import { usePastas, type PastaHistorico } from '@/lib/pastas/usePastas'
import { filtrarVisitas, type StatusHistorico, type VisitaHistorico } from '@/lib/visita/filtro'
import { useVisitas } from '@/lib/visita/useVisitas'

const LOCAIS: Record<Idioma, string> = {
  ptBR: 'pt-BR',
  en: 'en',
  es: 'es',
  fr: 'fr',
  de: 'de',
}

const FILTROS: StatusHistorico[] = ['todos', 'sincronizada', 'entregue', 'rascunho']

function rotuloStatus(status: string, t: Tradutor): string {
  if (status === 'entregue') return t('historicoEntregue')
  if (status === 'rascunho') return t('historicoRascunho')
  return t('historicoSincronizada')
}

function classeStatus(status: string): string {
  if (status === 'entregue') return 'history-status is-delivered'
  if (status === 'rascunho') return 'history-status is-draft'
  return 'history-status is-synced'
}

function textoCampo(valor: unknown): string {
  return typeof valor === 'string' && valor.trim() ? valor : ''
}

type PastaComNivel = PastaHistorico & { nivel: number }

type VersaoHistorico = {
  id: string
  autorNome: string | null
  dados: Record<string, unknown>
  status: string
  criadoEm: string
}

function ordenarPastas(pastas: PastaHistorico[]): PastaComNivel[] {
  const porPai = new Map<string | null, PastaHistorico[]>()
  for (const pasta of pastas) {
    const lista = porPai.get(pasta.parentId) ?? []
    lista.push(pasta)
    porPai.set(pasta.parentId, lista)
  }
  for (const lista of porPai.values()) lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const saida: PastaComNivel[] = []
  const visitados = new Set<string>()
  function visitar(pai: string | null, nivel: number) {
    for (const pasta of porPai.get(pai) ?? []) {
      if (visitados.has(pasta.id)) continue
      visitados.add(pasta.id)
      saida.push({ ...pasta, nivel })
      visitar(pasta.id, nivel + 1)
    }
  }
  visitar(null, 1)
  return saida
}

function IconeRelatorio() {
  return <Icon name="file-text" size={19} />
}

function IconeAcao({ tipo }: { tipo: 'abrir' | 'pdf' | 'copiar' }) {
  const icons: Record<typeof tipo, IconName> = {
    abrir: 'external-link',
    pdf: 'download',
    copiar: 'copy',
  }
  return <Icon name={icons[tipo]} size={16} />
}

export default function HistoricoPage() {
  const t = useT()
  const { avisar } = useToast()
  const { preferencias } = usePreferencias()
  const { visitas, carregando, falhou, atualizadoEm, recarregar } = useVisitas()
  const { pastas, recarregar: recarregarPastas } = usePastas()
  const [termo, setTermo] = useState('')
  const [status, setStatus] = useState<StatusHistorico>('todos')
  const [pastaAtiva, setPastaAtiva] = useState<'todas' | 'sem' | string>('todas')
  const [modalPasta, setModalPasta] = useState(false)
  const [nomePasta, setNomePasta] = useState('')
  const [parentPasta, setParentPasta] = useState('')
  const [salvandoPasta, setSalvandoPasta] = useState(false)
  const [editando, setEditando] = useState<VisitaHistorico | null>(null)
  const [formEdicao, setFormEdicao] = useState({ cliente: '', tipo: '', observacoes: '' })
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)
  const [comentariosDe, setComentariosDe] = useState<VisitaHistorico | null>(null)
  const [comentarios, setComentarios] = useState<
    Array<{
      id: string
      corpo: string
      autorNome: string
      criadoEm: string
      pendente?: boolean
      clientId?: string | null | null
    }>
  >([])
  const [carregandoComentarios, setCarregandoComentarios] = useState(false)
  const [novoComentario, setNovoComentario] = useState('')
  const [enviandoComentario, setEnviandoComentario] = useState(false)
  const [historicoDe, setHistoricoDe] = useState<VisitaHistorico | null>(null)
  const [versoes, setVersoes] = useState<VersaoHistorico[]>([])
  const [carregandoHistorico, setCarregandoHistorico] = useState(false)
  const [revertendo, setRevertendo] = useState<string | null>(null)

  const dialogoAberto = Boolean(comentariosDe || historicoDe || editando || modalPasta)

  const fecharDialogo = useCallback(() => {
    if (comentariosDe) {
      setComentariosDe(null)
      return
    }
    if (historicoDe) {
      setHistoricoDe(null)
      return
    }
    if (editando) {
      setEditando(null)
      return
    }
    if (modalPasta) setModalPasta(false)
  }, [comentariosDe, historicoDe, editando, modalPasta])

  useEffect(() => {
    if (!dialogoAberto) return
    const anterior = document.activeElement as HTMLElement | null
    const dialogo = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')
    if (!dialogo) return

    const focaveis = () =>
      Array.from(
        dialogo.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (elemento) =>
          !elemento.hasAttribute('disabled') && elemento.getClientRects().length > 0,
      )

    const primeiro =
      dialogo.querySelector<HTMLElement>('input, textarea, select') ?? focaveis()[0]
    primeiro?.focus()

    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        fecharDialogo()
        return
      }
      if (evento.key !== 'Tab') return

      const itens = focaveis()
      if (itens.length === 0) return
      const atual = document.activeElement as HTMLElement
      const indice = itens.indexOf(atual)

      if (evento.shiftKey && indice <= 0) {
        evento.preventDefault()
        itens[itens.length - 1]?.focus()
      } else if (!evento.shiftKey && indice === itens.length - 1) {
        evento.preventDefault()
        itens[0]?.focus()
      }
    }

    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.body.style.overflow = overflowAnterior
      anterior?.focus?.()
    }
  }, [dialogoAberto, fecharDialogo])

  useEffect(() => {
    const aoSucesso = (evento: Event) => {
      const id = (evento as CustomEvent<{ id?: string }>).detail?.id
      if (!id) return
      setComentarios((atuais) =>
        atuais.map((comentario) =>
          comentario.clientId === id ? { ...comentario, pendente: false } : comentario,
        ),
      )
    }
    const aoErro = (evento: Event) => {
      const id = (evento as CustomEvent<{ id?: string }>).detail?.id
      if (!id) return
      setComentarios((atuais) => atuais.filter((comentario) => comentario.clientId !== id))
      avisar(t('filaErro'), 'erro')
    }

    window.addEventListener('fila:sucesso', aoSucesso)
    window.addEventListener('fila:erro', aoErro)
    return () => {
      window.removeEventListener('fila:sucesso', aoSucesso)
      window.removeEventListener('fila:erro', aoErro)
    }
  }, [avisar, t])

  const pastasOrdenadas = useMemo(() => ordenarPastas(pastas), [pastas])
  const visiveis = useMemo(() => {
    const filtradas = filtrarVisitas(visitas, termo, status)
    if (pastaAtiva === 'todas') return filtradas
    if (pastaAtiva === 'sem') return filtradas.filter((visita) => !visita.pastaId)
    return filtradas.filter((visita) => visita.pastaId === pastaAtiva)
  }, [visitas, termo, status, pastaAtiva])

  const totais = useMemo(
    () => ({
      todos: visitas.length,
      entregues: visitas.filter((visita) => visita.status === 'entregue').length,
      rascunhos: visitas.filter((visita) => visita.status === 'rascunho').length,
    }),
    [visitas],
  )

  async function criarPasta(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!nomePasta.trim() || salvandoPasta) return
    setSalvandoPasta(true)
    try {
      const resposta = await fetch('/api/v1/pastas', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          nome: nomePasta.trim(),
          parentId: parentPasta || null,
        }),
      })
      if (!resposta.ok) {
        const erro = (await resposta.json().catch(() => null)) as { erro?: string } | null
        throw new Error(erro?.erro ?? 'Não foi possível criar a pasta.')
      }
      setNomePasta('')
      setParentPasta('')
      setModalPasta(false)
      recarregarPastas()
      avisar('Pasta criada.')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível criar a pasta.', 'erro')
    } finally {
      setSalvandoPasta(false)
    }
  }

  async function moverVisita(visitaId: string, pastaId: string | null) {
    try {
      const resposta = await fetch(`/api/v1/visitas/${visitaId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pastaId }),
      })
      if (!resposta.ok) throw new Error('Não foi possível mover o laudo.')
      recarregar()
      avisar('Laudo movido.')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível mover o laudo.', 'erro')
    }
  }

  function abrirEditor(visita: VisitaHistorico) {
    setEditando(visita)
    setFormEdicao({
      cliente: textoCampo(visita.dados?.cliente),
      tipo: textoCampo(visita.dados?.tipo),
      observacoes: textoCampo(visita.dados?.observacoes),
    })
  }

  async function salvarEdicao(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!editando || salvandoEdicao) return
    setSalvandoEdicao(true)
    try {
      const resposta = await fetch(`/api/v1/visitas/${editando.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ dados: formEdicao }),
      })
      if (!resposta.ok) {
        const erro = (await resposta.json().catch(() => null)) as { erro?: string } | null
        throw new Error(erro?.erro ?? 'Não foi possível salvar o laudo.')
      }
      setEditando(null)
      recarregar()
      avisar('Laudo atualizado.')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível salvar o laudo.', 'erro')
    } finally {
      setSalvandoEdicao(false)
    }
  }

  async function abrirComentarios(visita: VisitaHistorico) {
    setComentariosDe(visita)
    setComentarios([])
    setNovoComentario('')
    setCarregandoComentarios(true)
    try {
      const resposta = await fetch(`/api/v1/visitas/${visita.id}/comentarios`)
      if (!resposta.ok) throw new Error('Não foi possível carregar os comentários.')
      const corpo = (await resposta.json()) as { comentarios?: typeof comentarios }
      setComentarios((locais) => {
        // Não apaga um comentário otimista que ainda está na fila.
        const pendentes = locais.filter((item) => item.pendente)
        return [...(Array.isArray(corpo.comentarios) ? corpo.comentarios : []), ...pendentes]
      })
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível carregar os comentários.', 'erro')
    } finally {
      setCarregandoComentarios(false)
    }
  }

  async function enviarComentario(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!comentariosDe || !novoComentario.trim()) return

    const texto = novoComentario.trim()
    const clientId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `local-${Date.now()}-${Math.random().toString(16).slice(2)}`
    const url = `/api/v1/visitas/${comentariosDe.id}/comentarios`
    const temporario = {
      id: `local-${clientId}`,
      corpo: texto,
      autorNome: t('comentarioVoce'),
      criadoEm: new Date().toISOString(),
      pendente: true,
      clientId,
    }

    // A conversa aparece no mesmo clique; a rede corre atrás.
    setComentarios((atuais) => [...atuais, temporario])
    setNovoComentario('')
    setEnviandoComentario(false)

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enfileirarAcao({ id: clientId, url, method: 'POST', body: { corpo: texto, clientId } })
      avisar(t('filaSalva'), 'info')
      return
    }

    try {
      const resposta = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ corpo: texto, clientId }),
      })
      if (!resposta.ok) {
        const erro = (await resposta.json().catch(() => null)) as { erro?: string } | null
        setComentarios((atuais) => atuais.filter((item) => item.id !== temporario.id))
        avisar(erro?.erro ?? t('filaErro'), 'erro')
        return
      }
      const corpo = (await resposta.json()) as {
        comentario: { id: string; corpo: string; autorNome: string; criadoEm: string; clientId?: string | null }
      }
      setComentarios((atuais) =>
        atuais.map((item) =>
          item.id === temporario.id ? { ...corpo.comentario, pendente: false } : item,
        ),
      )
    } catch {
      // Sem resposta: a ação fica no aparelho e o processador global envia.
      enfileirarAcao({ id: clientId, url, method: 'POST', body: { corpo: texto, clientId } })
      avisar(t('filaSalva'), 'info')
    }
  }

  async function abrirHistorico(visita: VisitaHistorico) {
    setHistoricoDe(visita)
    setVersoes([])
    setCarregandoHistorico(true)
    try {
      const resposta = await fetch(`/api/v1/visitas/${visita.id}/historico`)
      const corpo = (await resposta.json().catch(() => ({}))) as {
        versoes?: VersaoHistorico[]
        erro?: string
      }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível carregar o histórico.')
      setVersoes(Array.isArray(corpo.versoes) ? corpo.versoes : [])
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível carregar o histórico.', 'erro')
    } finally {
      setCarregandoHistorico(false)
    }
  }

  async function reverterVersao(versaoId: string) {
    if (!historicoDe || revertendo) return
    setRevertendo(versaoId)
    try {
      const resposta = await fetch(
        `/api/v1/visitas/${historicoDe.id}/historico/${versaoId}/reverter`,
        { method: 'POST' },
      )
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível reverter o laudo.')
      recarregar()
      await abrirHistorico(historicoDe)
      avisar('Laudo revertido para a versão selecionada.')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível reverter o laudo.', 'erro')
    } finally {
      setRevertendo(null)
    }
  }

  async function copiarLink(visita: VisitaHistorico) {
    await executarOtimista({
      aplicar: () => undefined,
      executar: async () => {
        await navigator.clipboard.writeText(`${window.location.origin}/o/${visita.token}`)
      },
      aoSucesso: () => avisar(t('historicoCopiado')),
      aoErro: () => avisar(t('historicoErroCopiar'), 'erro'),
    })
  }

  const formatoData = new Intl.DateTimeFormat(LOCAIS[preferencias.idioma], {
    dateStyle: 'medium',
  })
  const formatoHora = new Intl.DateTimeFormat(LOCAIS[preferencias.idioma], {
    timeStyle: 'short',
  })
  const formatoNumeros = new Intl.NumberFormat(LOCAIS[preferencias.idioma])

  return (
    <main className="history-page">
      <header className="history-page-header">
        <div>
          <p className="eyebrow">{t('homeEyebrow')}</p>
          <h1>{t('historicoTitulo')}</h1>
          <p className="history-page-subtitle">{t('historicoSubtitulo')}</p>
        </div>
        <Link href="/visitas/nova" className="btn btn-primary history-new-button">
          <Icon name="plus" size={16} />
          {t('homeAcao')}
        </Link>
      </header>

      <section className="history-metrics" aria-label={t('historicoTitulo')} aria-busy={carregando}>
        {carregando ? (
          [0, 1, 2].map((item) => (
            <article className="history-metric" key={item}>
              <Skeleton linhas={2} />
            </article>
          ))
        ) : !falhou ? (
          <>
            <article className="history-metric">
              <span>{t('historicoTotalRegistros')}</span>
              <strong>{formatoNumeros.format(totais.todos)}</strong>
            </article>
            <article className="history-metric">
              <span>{t('historicoEntregue')}</span>
              <strong>{formatoNumeros.format(totais.entregues)}</strong>
            </article>
            <article className="history-metric">
              <span>{t('historicoRascunho')}</span>
              <strong>{formatoNumeros.format(totais.rascunhos)}</strong>
            </article>
          </>
        ) : null}
      </section>

      <section className="history-folders" aria-label="Pastas de laudos">
        <div className="history-folders-row">
          <button
            type="button"
            className={pastaAtiva === 'todas' ? 'history-folder is-active' : 'history-folder'}
            onClick={() => setPastaAtiva('todas')}
          >
            Todas
          </button>
          <button
            type="button"
            className={pastaAtiva === 'sem' ? 'history-folder is-active' : 'history-folder'}
            onClick={() => setPastaAtiva('sem')}
          >
            Sem pasta
          </button>
          {pastasOrdenadas.map((pasta) => (
            <button
              key={pasta.id}
              type="button"
              className={pastaAtiva === pasta.id ? 'history-folder is-active' : 'history-folder'}
              style={{ paddingLeft: 10 + (pasta.nivel - 1) * 12 }}
              onClick={() => setPastaAtiva(pasta.id)}
              title={pasta.nome}
            >
              {pasta.nome}
            </button>
          ))}
          <button type="button" className="history-folder history-folder-new" onClick={() => setModalPasta(true)}>
            + Nova pasta
          </button>
        </div>
      </section>

      <section className="history-workspace" aria-label={t('historicoBusca')}>
        <div className="history-toolbar">
          <label className="history-search">
            <span className="history-search-icon" aria-hidden="true">
              <Icon name="search" size={17} />
            </span>
            <span className="sr-only">{t('historicoBusca')}</span>
            <input
              id="busca-historico"
              type="search"
              value={termo}
              placeholder={t('historicoBuscaPlaceholder')}
              onChange={(evento) => setTermo(evento.target.value)}
            />
          </label>

          <div className="history-filters" role="group" aria-label={t('historicoFiltro')}>
            {FILTROS.map((filtro) => (
              <button
                key={filtro}
                type="button"
                aria-pressed={status === filtro}
                onClick={() => setStatus(filtro)}
                className={status === filtro ? 'history-filter is-active' : 'history-filter'}
              >
                {filtro === 'todos' ? t('historicoTodos') : rotuloStatus(filtro, t)}
              </button>
            ))}
          </div>
        </div>

        {carregando ? (
          <div className="history-loading">
            <Skeleton linhas={6} label={t('carregando')} />
          </div>
        ) : falhou ? (
          <div className="history-state" role="alert">
            <p>{t('historicoErro')}</p>
            <button type="button" className="btn btn-primary" onClick={recarregar}>
              {t('historicoTentar')}
            </button>
          </div>
        ) : visiveis.length === 0 ? (
          <div className="history-state">
            <span className="history-empty-icon"><IconeRelatorio /></span>
            <h2>{t('historicoVazio')}</h2>
          </div>
        ) : (
          <>
            <div className="history-results-line">
              <p>{t('historicoResultados', { n: formatoNumeros.format(visiveis.length) })}</p>
              {atualizadoEm && (
                <p aria-live="polite">
                  {t('histAtualizado', { hora: formatoHora.format(atualizadoEm) })}
                </p>
              )}
            </div>

            <div className="history-table-scroll">
              <table className="history-table">
                <thead>
                  <tr>
                    <th scope="col">{t('historicoColCliente')}</th>
                    <th scope="col">{t('historicoColData')}</th>
                    <th scope="col">{t('historicoColStatus')}</th>
                    <th scope="col">Pasta</th>
                    <th scope="col">{t('historicoColAcoes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((visita) => {
                    const cliente = textoCampo(visita.dados?.cliente) || t('historicoSemCliente')
                    const tipo = textoCampo(visita.dados?.tipo)
                    const data = new Date(visita.capturadoEm)
                    const dataValida = !Number.isNaN(data.getTime())

                    return (
                      <tr key={visita.id}>
                        <td>
                          <div className="history-client-cell">
                            <span className="history-client-icon"><IconeRelatorio /></span>
                            <span className="history-client-copy">
                              <strong>{cliente}</strong>
                              {tipo && <small>{tipo}</small>}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="history-date">
                            {dataValida ? formatoData.format(data) : t('historicoSemData')}
                          </span>
                          {dataValida && <small className="history-date-time">{formatoHora.format(data)}</small>}
                        </td>
                        <td>
                          <span className={classeStatus(visita.status)}>
                            <span aria-hidden="true" />
                            {rotuloStatus(visita.status, t)}
                          </span>
                        </td>
                        <td>
                          <select
                            className="history-folder-select"
                            aria-label={`Pasta de ${cliente}`}
                            value={visita.pastaId ?? ''}
                            onChange={(evento) => void moverVisita(visita.id, evento.target.value || null)}
                          >
                            <option value="">Sem pasta</option>
                            {pastasOrdenadas.map((pasta) => (
                              <option key={pasta.id} value={pasta.id}>
                                {'— '.repeat(pasta.nivel - 1)}
                                {pasta.nome}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <div className="history-actions">
                            <button type="button" onClick={() => void abrirHistorico(visita)} className="history-action-link">
                              <Icon name="history" size={16} />
                              <span>Histórico</span>
                            </button>
                            <button type="button" onClick={() => void abrirComentarios(visita)} className="history-action-link">
                              <Icon name="users" size={16} />
                              <span>Comentários</span>
                            </button>
                            {visita.status !== 'entregue' && (
                              <button type="button" onClick={() => abrirEditor(visita)} className="history-action-link">
                                <Icon name="pencil" size={16} />
                                <span>Editar</span>
                              </button>
                            )}
                            <a href={`/o/${visita.token}`} target="_blank" rel="noreferrer" className="history-action-link">
                              <IconeAcao tipo="abrir" />
                              <span>{t('historicoAbrir')}</span>
                            </a>
                            <a href={`/api/v1/visitas/${visita.id}/pdf`} className="history-action-link">
                              <IconeAcao tipo="pdf" />
                              <span>{t('historicoBaixar')}</span>
                            </a>
                            <button type="button" onClick={() => void copiarLink(visita)} className="history-action-link">
                              <IconeAcao tipo="copiar" />
                              <span>{t('historicoCopiar')}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <AnuncioPlanoGratuito posicao="historico" formato="card" />

      {comentariosDe && (
        <div
          className="product-modal-backdrop"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) setComentariosDe(null)
          }}
        >
          <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="comentarios-titulo">
            <header className="product-modal-header">
              <div>
                <h2 id="comentarios-titulo">Comentários</h2>
                <p>{textoCampo(comentariosDe.dados?.cliente) || 'Laudo'} · conversa da equipe</p>
              </div>
              <button type="button" className="product-button" onClick={() => setComentariosDe(null)}>
                Fechar
              </button>
            </header>
            <div className="comment-list" aria-live="polite">
              {carregandoComentarios ? (
                <p className="product-help">Carregando comentários…</p>
              ) : comentarios.length === 0 ? (
                <p className="product-help">Nenhum comentário ainda. Comece a conversa.</p>
              ) : (
                comentarios.map((comentario) => (
                  <article
                    key={comentario.id}
                    className={comentario.pendente ? 'comment-item is-pending' : 'comment-item'}
                  >
                    <header>
                      <strong>{comentario.autorNome}</strong>
                      <time dateTime={comentario.criadoEm}>
                        {new Date(comentario.criadoEm).toLocaleString('pt-BR')}
                      </time>
                    </header>
                    <p>{comentario.corpo}</p>
                    {comentario.pendente ? (
                      <small className="comment-pending">{t('filaEnviando')}</small>
                    ) : null}
                  </article>
                ))
              )}
            </div>
            <form onSubmit={(evento) => void enviarComentario(evento)} className="comment-form">
              <label htmlFor="novo-comentario" className="sr-only">Novo comentário</label>
              <textarea
                id="novo-comentario"
                className="product-textarea"
                value={novoComentario}
                onChange={(evento) => setNovoComentario(evento.target.value)}
                maxLength={2000}
                placeholder="Escreva um comentário para a equipe…"
                required
              />
              <button
                type="submit"
                className="product-button product-button-primary"
                disabled={enviandoComentario || !novoComentario.trim()}
              >
                {enviandoComentario ? 'Enviando…' : 'Comentar'}
              </button>
            </form>
          </section>
        </div>
      )}

      {historicoDe && (
        <div
          className="product-modal-backdrop"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) setHistoricoDe(null)
          }}
        >
          <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="historico-titulo">
            <header className="product-modal-header">
              <div>
                <h2 id="historico-titulo">Histórico do laudo</h2>
                <p>{textoCampo(historicoDe.dados?.cliente) || 'Laudo'} · cada edição gera uma versão</p>
              </div>
              <button type="button" className="product-button" onClick={() => setHistoricoDe(null)}>
                Fechar
              </button>
            </header>

            {historicoDe.status === 'entregue' && (
              <p className="product-help" role="note" style={{ marginTop: 14 }}>
                Este laudo está entregue e continua somente leitura. As versões ficam disponíveis para consulta.
              </p>
            )}

            <div className="history-version-list" aria-live="polite">
              {carregandoHistorico ? (
                <p className="product-help">Carregando versões…</p>
              ) : versoes.length === 0 ? (
                <p className="product-help">Nenhuma versão registrada ainda.</p>
              ) : (
                versoes.map((versao, indice) => (
                  <article className="history-version" key={versao.id}>
                    <header className="history-version-head">
                      <div>
                        <strong>{versao.autorNome || 'Autor não identificado'}</strong>
                        <time dateTime={versao.criadoEm}>
                          {new Date(versao.criadoEm).toLocaleString('pt-BR')}
                        </time>
                      </div>
                      <span className="history-version-badge">
                        {indice === 0 ? 'Atual' : rotuloStatus(versao.status, t)}
                      </span>
                    </header>
                    <div className="history-version-data">
                      <span><strong>Cliente:</strong> {textoCampo(versao.dados?.cliente) || '—'}</span>
                      <span><strong>Tipo:</strong> {textoCampo(versao.dados?.tipo) || '—'}</span>
                      <span><strong>Observações:</strong> {textoCampo(versao.dados?.observacoes) || '—'}</span>
                    </div>
                    {indice > 0 && (
                      <button
                        type="button"
                        className="product-button"
                        disabled={historicoDe.status === 'entregue' || revertendo !== null}
                        onClick={() => void reverterVersao(versao.id)}
                      >
                        {revertendo === versao.id ? 'Revertendo…' : 'Reverter para esta versão'}
                      </button>
                    )}
                  </article>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {editando && (
        <div
          className="product-modal-backdrop"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) setEditando(null)
          }}
        >
          <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="editar-laudo-titulo">
            <header className="product-modal-header">
              <div>
                <h2 id="editar-laudo-titulo">Editar laudo</h2>
                <p>Laudos entregues são somente leitura. Drafts e sincronizados podem ser corrigidos.</p>
              </div>
              <button type="button" className="product-button" onClick={() => setEditando(null)}>
                Fechar
              </button>
            </header>
            <form onSubmit={(evento) => void salvarEdicao(evento)} style={{ marginTop: 18 }}>
              <div className="product-field">
                <label htmlFor="editar-cliente">Cliente</label>
                <input
                  id="editar-cliente"
                  className="product-input"
                  value={formEdicao.cliente}
                  onChange={(evento) => setFormEdicao((atual) => ({ ...atual, cliente: evento.target.value }))}
                  maxLength={200}
                  required
                  autoFocus
                />
              </div>
              <div className="product-field" style={{ marginTop: 14 }}>
                <label htmlFor="editar-tipo">Tipo de visita</label>
                <input
                  id="editar-tipo"
                  className="product-input"
                  value={formEdicao.tipo}
                  onChange={(evento) => setFormEdicao((atual) => ({ ...atual, tipo: evento.target.value }))}
                  maxLength={100}
                  required
                />
              </div>
              <div className="product-field" style={{ marginTop: 14 }}>
                <label htmlFor="editar-observacoes">Observações</label>
                <textarea
                  id="editar-observacoes"
                  className="product-textarea"
                  value={formEdicao.observacoes}
                  onChange={(evento) => setFormEdicao((atual) => ({ ...atual, observacoes: evento.target.value }))}
                  maxLength={2000}
                />
              </div>
              <div className="product-actions" style={{ marginTop: 18 }}>
                <button type="button" className="product-button" onClick={() => setEditando(null)}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="product-button product-button-primary"
                  disabled={salvandoEdicao}
                >
                  {salvandoEdicao ? 'Salvando…' : 'Salvar alterações'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {modalPasta && (
        <div
          className="product-modal-backdrop"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) setModalPasta(false)
          }}
        >
          <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="nova-pasta-titulo">
            <header className="product-modal-header">
              <div>
                <h2 id="nova-pasta-titulo">Nova pasta</h2>
                <p>Organize laudos em até quatro níveis de pastas.</p>
              </div>
              <button type="button" className="product-button" onClick={() => setModalPasta(false)}>
                Fechar
              </button>
            </header>
            <form onSubmit={(evento) => void criarPasta(evento)} style={{ marginTop: 18 }}>
              <div className="product-field">
                <label htmlFor="pasta-nome">Nome da pasta</label>
                <input
                  id="pasta-nome"
                  className="product-input"
                  value={nomePasta}
                  onChange={(evento) => setNomePasta(evento.target.value)}
                  maxLength={80}
                  autoFocus
                  required
                />
              </div>
              <div className="product-field" style={{ marginTop: 14 }}>
                <label htmlFor="pasta-pai">Pasta pai</label>
                <select
                  id="pasta-pai"
                  className="product-select"
                  value={parentPasta}
                  onChange={(evento) => setParentPasta(evento.target.value)}
                >
                  <option value="">Raiz</option>
                  {pastasOrdenadas
                    .filter((pasta) => pasta.nivel < 4)
                    .map((pasta) => (
                      <option key={pasta.id} value={pasta.id}>
                        {'— '.repeat(pasta.nivel - 1)}
                        {pasta.nome}
                      </option>
                    ))}
                </select>
              </div>
              <div className="product-actions" style={{ marginTop: 18 }}>
                <button type="button" className="product-button" onClick={() => setModalPasta(false)}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="product-button product-button-primary"
                  disabled={salvandoPasta || !nomePasta.trim()}
                >
                  {salvandoPasta ? 'Criando…' : 'Criar pasta'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

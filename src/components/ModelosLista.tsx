'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'

import BotaoCopiar from '@/components/BotaoCopiar'
import Icon from '@/components/Icon'
import { idModeloPronto } from '@/lib/modelos/prontos'
import type { CampoModelo, ModeloPronto } from '@/lib/modelos/tipos'

type Modelo = {
  id: string
  nome: string
  descricao?: string | null
  categoria?: string | null
  campos: Array<Record<string, unknown>>
  tokenCompartilhamento?: string | null
}

function camposDoModelo(campos: unknown): Array<Record<string, unknown>> {
  return Array.isArray(campos)
    ? campos.filter((campo): campo is Record<string, unknown> => Boolean(campo) && typeof campo === 'object')
    : []
}

function contarCampos(campos: Array<Record<string, unknown>>): number {
  return campos.filter((campo) => campo.tipo !== 'secao').length
}

function rotulos(campos: Array<Record<string, unknown>>): string[] {
  return campos
    .map((campo) =>
      typeof campo.rotulo === 'string'
        ? campo.rotulo
        : typeof campo.label === 'string'
          ? campo.label
          : '',
    )
    .filter(Boolean)
}

export default function ModelosLista() {
  const [modelos, setModelos] = useState<Modelo[]>([])
  const [prontos, setProntos] = useState<ModeloPronto[]>([])
  const [podePersonalizar, setPodePersonalizar] = useState(true)
  const [totalPersonalizados, setTotalPersonalizados] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [ocupadoId, setOcupadoId] = useState<string | null>(null)
  const [links, setLinks] = useState<Record<string, string>>({})
  const [categoria, setCategoria] = useState<string>('Todos')

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      const resposta = await fetch('/api/v1/modelos', { cache: 'no-store' })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        modelos?: Modelo[]
        prontos?: ModeloPronto[]
        podePersonalizar?: boolean
        totalPersonalizados?: number
        erro?: string
      }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível carregar os modelos.')
      setPodePersonalizar(corpo.podePersonalizar !== false)
      setTotalPersonalizados(
        typeof corpo.totalPersonalizados === 'number' ? corpo.totalPersonalizados : 0,
      )
      setModelos(
        (Array.isArray(corpo.modelos) ? corpo.modelos : []).map((modelo) => ({
          ...modelo,
          campos: camposDoModelo(modelo.campos),
        })),
      )
      setProntos(Array.isArray(corpo.prontos) ? corpo.prontos : [])
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar os modelos.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const totalCampos = useMemo(
    () => modelos.reduce((soma, modelo) => soma + contarCampos(modelo.campos), 0),
    [modelos],
  )

  const categorias = useMemo(() => {
    const lista = new Set<string>()
    for (const pronto of prontos) {
      if (pronto.categoria) lista.add(pronto.categoria)
    }
    return ['Todos', ...Array.from(lista)]
  }, [prontos])

  const prontosFiltrados = useMemo(
    () =>
      categoria === 'Todos'
        ? prontos
        : prontos.filter((pronto) => pronto.categoria === categoria),
    [categoria, prontos],
  )

  async function compartilhar(modelo: Modelo) {
    setErro(null)
    setMensagem(null)
    setOcupadoId(modelo.id)
    try {
      const resposta = await fetch(`/api/v1/modelos/${encodeURIComponent(modelo.id)}/compartilhar`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        erro?: string
        caminho?: string
        token?: string
      }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível gerar o link.')
      const caminho = corpo.caminho ?? (corpo.token ? `/m/${corpo.token}` : '')
      if (!caminho) throw new Error('Link não retornado pelo servidor.')
      setLinks((atuais) => ({ ...atuais, [modelo.id]: caminho }))
      setModelos((atuais) =>
        atuais.map((item) =>
          item.id === modelo.id
            ? { ...item, tokenCompartilhamento: corpo.token ?? item.tokenCompartilhamento }
            : item,
        ),
      )
      setMensagem('Link de compartilhamento pronto. Quem abrir e estiver logado pode salvar uma cópia na conta.')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível gerar o link.')
    } finally {
      setOcupadoId(null)
    }
  }

  async function excluir(modelo: Modelo) {
    if (!window.confirm(`Excluir o modelo "${modelo.nome}"? Os laudos já emitidos não são afetados.`)) {
      return
    }
    setErro(null)
    setMensagem(null)
    setOcupadoId(modelo.id)
    try {
      const resposta = await fetch(`/api/v1/modelos/${encodeURIComponent(modelo.id)}`, {
        method: 'DELETE',
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível excluir o modelo.')
      setModelos((atuais) => atuais.filter((item) => item.id !== modelo.id))
      setMensagem(`Modelo "${modelo.nome}" excluído.`)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível excluir o modelo.')
    } finally {
      setOcupadoId(null)
    }
  }

  async function salvarPronto(pronto: ModeloPronto) {
    setErro(null)
    setMensagem(null)
    setOcupadoId(pronto.id)
    try {
      const resposta = await fetch('/api/v1/modelos', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          nome: pronto.nome,
          descricao: pronto.descricao,
          categoria: pronto.categoria,
          campos: pronto.campos,
        }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        erro?: string
        modelo?: Modelo
      }
      if (!resposta.ok || !corpo.modelo) {
        throw new Error(corpo.erro ?? 'Não foi possível salvar o modelo pronto.')
      }
      const novo: Modelo = {
        ...corpo.modelo,
        campos: camposDoModelo(corpo.modelo.campos),
      }
      setModelos((atuais) => [novo, ...atuais])
      setMensagem(`Modelo "${pronto.nome}" salvo na sua biblioteca. Agora você pode editar ou compartilhar.`)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o modelo pronto.')
    } finally {
      setOcupadoId(null)
    }
  }

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Biblioteca de estrutura</p>
          <h1>Modelos de laudo</h1>
          <p>
            {podePersonalizar
              ? 'Crie seus próprios modelos, edite, compartilhe por link e use modelos prontos para começar mais rápido.'
              : 'No plano Gratuito você usa os modelos prontos. Modelos personalizados ficam disponíveis nos planos pagos.'}
          </p>
        </div>
        {podePersonalizar && (
          <div className="product-actions">
            <Link href="/modelos/novo" className="product-button product-button-primary">
              <Icon name="plus" size={16} /> Criar modelo
            </Link>
          </div>
        )}
      </header>

      {erro && (
        <p className="product-disabled-note" role="alert">
          {erro}{' '}
          <button type="button" className="product-button" onClick={() => void carregar()}>
            Tentar novamente
          </button>
        </p>
      )}
      {mensagem && (
        <p className="product-help" role="status">
          {mensagem}
        </p>
      )}

      {carregando ? (
        <section className="product-card" aria-busy="true"><p>Carregando modelos.</p></section>
      ) : (
        <>
          {!podePersonalizar && (
            <section className="product-card" role="status">
              <p className="product-eyebrow">Plano Gratuito</p>
              <h2>Modelos personalizados nos planos pagos</h2>
              <p className="product-help">
                No plano Gratuito você usa somente os modelos prontos abaixo. Criar, editar,
                compartilhar ou importar modelos personalizados está disponível nos planos pagos
                {totalPersonalizados > 0
                  ? ` (${totalPersonalizados} modelo(s) personalizado(s) desta organização ficam bloqueados até o upgrade).`
                  : ' (em desenvolvimento).'}
              </p>
              <div className="product-actions" style={{ marginTop: 12 }}>
                <Link href="/planos" className="product-button">Ver planos</Link>
              </div>
            </section>
          )}

          {podePersonalizar && (
          <>
          <section className="product-stats" aria-label="Resumo dos modelos">
            <div className="product-stat"><strong>{String(modelos.length).padStart(2, '0')}</strong><span>Modelos salvos</span></div>
            <div className="product-stat"><strong>{totalCampos}</strong><span>Campos configurados</span></div>
          </section>

          <section aria-label="Modelos salvos">
            <div className="product-section-heading">
              <div>
                <h2>Meus modelos</h2>
                <p>Modelos da sua organização. Edite, compartilhe por link ou exclua quando quiser.</p>
              </div>
            </div>

            {modelos.length === 0 ? (
              <div className="product-card">
                <p className="product-help">Nenhum modelo cadastrado ainda.</p>
                <div className="product-actions" style={{ marginTop: 12 }}>
                  <Link href="/modelos/novo" className="product-button product-button-primary">
                    <Icon name="plus" size={16} /> Criar o primeiro modelo
                  </Link>
                </div>
              </div>
            ) : (
              <div className="product-list">
                {modelos.map((modelo) => {
                  const campos = modelo.campos
                  const rotulosModelo = rotulos(campos)
                  const caminho = links[modelo.id] ?? (modelo.tokenCompartilhamento ? `/m/${modelo.tokenCompartilhamento}` : null)
                  const urlCompartilhada = caminho && typeof window !== 'undefined' ? `${window.location.origin}${caminho}` : caminho
                  const ocupado = ocupadoId === modelo.id
                  return (
                    <article className="product-report-row" key={modelo.id}>
                      <div className="product-report-main">
                        <span className="product-report-icon"><Icon name="blocks" size={19} /></span>
                        <div>
                          <h2>{modelo.nome}</h2>
                          <p>
                            {modelo.descricao?.trim() ||
                              `${campos.length} campo(s)${rotulosModelo.length > 0 ? ` · ${rotulosModelo.slice(0, 3).join(', ')}${rotulosModelo.length > 3 ? '…' : ''}` : ''}`}
                          </p>
                          <div className="product-report-meta">
                            <span>{modelo.categoria?.trim() || 'Personalizado'}</span>
                            <span>{modelo.id.slice(0, 8)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="product-actions">
                        <Link className="product-button" href={`/modelos/${modelo.id}/editar`}>
                          Editar
                        </Link>
                        <button
                          type="button"
                          className="product-button"
                          onClick={() => void compartilhar(modelo)}
                          disabled={ocupado}
                        >
                          Compartilhar
                        </button>
                        <button
                          type="button"
                          className="product-button"
                          onClick={() => void excluir(modelo)}
                          disabled={ocupado}
                          aria-label={`Excluir ${modelo.nome}`}
                        >
                          <Icon name="trash-2" size={15} /> Excluir
                        </button>
                      </div>
                      {urlCompartilhada && (
                        <div className="product-share-row" style={{ flexBasis: '100%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                          <span className="product-help">Link para salvar em outra conta:</span>
                          <code style={{ overflowWrap: 'anywhere' }}>{urlCompartilhada}</code>
                          <BotaoCopiar
                            valor={String(urlCompartilhada)}
                            rotulo="Copiar link"
                            copiadoRotulo="Link copiado"
                            className="product-button"
                          />
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
          </>
          )}

          <section aria-label="Modelos prontos" style={{ marginTop: 24 }}>
            <div className="product-section-heading">
              <div>
                <h2>Modelos prontos</h2>
                <p>
                  {podePersonalizar
                    ? 'Biblioteca de exemplos por área. Salve uma cópia na sua conta e ajuste os campos como precisar.'
                    : 'Biblioteca disponível no plano Gratuito. Use um modelo pronto direto em um novo laudo.'}
                </p>
              </div>
              <span className="product-status">{prontosFiltrados.length} modelo(s)</span>
            </div>

            {categorias.length > 1 && (
              <div className="product-actions" role="tablist" aria-label="Categorias de modelos prontos" style={{ marginBottom: 12 }}>
                {categorias.map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={categoria === item}
                    className={categoria === item ? 'product-button product-button-primary' : 'product-button'}
                    onClick={() => setCategoria(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}

            {prontosFiltrados.length === 0 ? (
              <div className="product-card">
                <p className="product-help">Nenhum modelo pronto disponível para esta categoria.</p>
              </div>
            ) : (
              <div className="product-list">
                {prontosFiltrados.map((pronto) => {
                  const campos = pronto.campos as CampoModelo[]
                  const ocupado = ocupadoId === pronto.id
                  return (
                    <article className="product-report-row" key={pronto.id}>
                      <div className="product-report-main">
                        <span className="product-report-icon"><Icon name="blocks" size={19} /></span>
                        <div>
                          <h2>{pronto.nome}</h2>
                          <p>{pronto.descricao}</p>
                          <div className="product-report-meta">
                            <span>{pronto.categoria}</span>
                            <span>{contarCampos(campos as unknown as Array<Record<string, unknown>>)} campo(s)</span>
                          </div>
                        </div>
                      </div>
                      <div className="product-actions">
                        {podePersonalizar ? (
                          <button
                            type="button"
                            className="product-button product-button-primary"
                            onClick={() => void salvarPronto(pronto)}
                            disabled={ocupado}
                            aria-label={`Salvar ${pronto.nome} na minha conta`}
                          >
                            <Icon name="plus" size={15} /> Salvar na minha conta
                          </button>
                        ) : (
                          <Link
                            href={`/visitas/nova?modelo=${encodeURIComponent(idModeloPronto(pronto.id))}`}
                            className="product-button product-button-primary"
                            aria-label={`Usar ${pronto.nome} em um novo laudo`}
                          >
                            <Icon name="plus" size={15} /> Usar no novo laudo
                          </Link>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}

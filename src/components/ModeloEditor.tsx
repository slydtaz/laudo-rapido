'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'

import Icon from '@/components/Icon'
import { usePlano } from '@/lib/saas/usePlano'
import {
  TIPOS_CAMPO_MODELO,
  tipoComOpcoes,
  tipoNumerico,
  type TipoCampoModelo,
} from '@/lib/modelos/tipos'

type CampoUI = {
  id: number
  label: string
  type: string
  required: boolean
  opcoes: string
  dica: string
  placeholder: string
  valorPadrao: string
  largura: '' | 'meia' | 'inteira'
  minimo: string
  maximo: string
  unidade: string
  minCaracteres: string
  maxCaracteres: string
}

const TIPOS_DE_CAMPO = TIPOS_CAMPO_MODELO.filter((tipo) => tipo !== 'secao')
const CATEGORIAS_SUGERIDAS = ['Personalizado', 'Técnico', 'Saúde', 'Serviços', 'Jurídico', 'Financeiro']

function campoNovo(id: number, label: string, type: string, required = false): CampoUI {
  return {
    id,
    label,
    type,
    required,
    opcoes: '',
    dica: '',
    placeholder: '',
    valorPadrao: '',
    largura: '',
    minimo: '',
    maximo: '',
    unidade: '',
    minCaracteres: '',
    maxCaracteres: '',
  }
}

const CAMPOS_INICIAIS: CampoUI[] = [
  campoNovo(1, 'Identificação do responsável', 'Texto curto', true),
  campoNovo(2, 'Data e horário', 'Data e hora', true),
  campoNovo(3, 'Descrição dos fatos', 'Texto longo', true),
]

function numeroOuUndefined(valor: string): number | undefined {
  if (!valor.trim()) return undefined
  const numero = Number(valor.trim().replace(',', '.'))
  return Number.isFinite(numero) ? numero : undefined
}

function normalizarTipo(tipo: unknown): TipoCampoModelo {
  return (TIPOS_CAMPO_MODELO as readonly string[]).includes(String(tipo))
    ? (tipo as TipoCampoModelo)
    : 'Texto curto'
}

export default function ModeloEditor({ modeloId }: { modeloId?: string }) {
  const router = useRouter()
  const { dados: dadosPlano } = usePlano()
  const editando = Boolean(modeloId)
  const [nome, setNome] = useState(editando ? '' : 'Novo modelo de laudo')
  const [descricao, setDescricao] = useState('')
  const [categoria, setCategoria] = useState('Personalizado')
  const [campos, setCampos] = useState<CampoUI[]>(editando ? [] : CAMPOS_INICIAIS)
  const [carregando, setCarregando] = useState(editando)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!modeloId) return
    let ativo = true
    const carregar = async () => {
      try {
        const resposta = await fetch(`/api/v1/modelos/${encodeURIComponent(modeloId)}`, {
          cache: 'no-store',
        })
        const corpo = (await resposta.json().catch(() => ({}))) as {
          erro?: string
          modelo?: {
            nome?: string
            descricao?: string | null
            categoria?: string | null
            campos?: Array<Record<string, unknown>>
          }
        }
        if (!resposta.ok || !corpo.modelo) {
          throw new Error(corpo.erro ?? 'Não foi possível carregar o modelo.')
        }
        if (!ativo) return
        setNome(typeof corpo.modelo.nome === 'string' ? corpo.modelo.nome : '')
        setDescricao(typeof corpo.modelo.descricao === 'string' ? corpo.modelo.descricao : '')
        setCategoria(
          typeof corpo.modelo.categoria === 'string' && corpo.modelo.categoria.trim()
            ? corpo.modelo.categoria
            : 'Personalizado',
        )
        const camposApi = Array.isArray(corpo.modelo.campos) ? corpo.modelo.campos : []
        setCampos(
          camposApi.map((campo, indice) => {
            const id = typeof campo.id === 'number' && campo.id > 0 ? campo.id : indice + 1
            const opcoes = Array.isArray(campo.opcoes)
              ? campo.opcoes.filter((item): item is string => typeof item === 'string').join(', ')
              : ''
            const texto = (valor: unknown) => (typeof valor === 'string' ? valor : '')
            const numero = (valor: unknown) =>
              typeof valor === 'number' && Number.isFinite(valor) ? String(valor) : ''
            const larguraBruta = campo.largura
            const largura = larguraBruta === 'meia' || larguraBruta === 'inteira' ? larguraBruta : ''
            return {
              id,
              label:
                typeof campo.rotulo === 'string'
                  ? campo.rotulo
                  : typeof campo.label === 'string'
                    ? campo.label
                    : `Campo ${indice + 1}`,
              type: typeof campo.tipo === 'string' ? campo.tipo : 'Texto curto',
              required: campo.obrigatorio === true,
              opcoes,
              dica: texto(campo.dica),
              placeholder: texto(campo.placeholder),
              valorPadrao: texto(campo.valorPadrao),
              largura,
              minimo: numero(campo.minimo),
              maximo: numero(campo.maximo),
              unidade: texto(campo.unidade),
              minCaracteres: numero(campo.minCaracteres),
              maxCaracteres: numero(campo.maxCaracteres),
            }
          }),
        )
      } catch (falha) {
        if (ativo) {
          setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar o modelo.')
        }
      } finally {
        if (ativo) setCarregando(false)
      }
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [modeloId])

  function atualizarCampo(id: number, patch: Partial<CampoUI>) {
    setCampos((atuais) => atuais.map((campo) => (campo.id === id ? { ...campo, ...patch } : campo)))
  }

  function adicionarCampo() {
    setCampos((atuais) => [
      ...atuais,
      campoNovo(Math.max(0, ...atuais.map((campo) => campo.id)) + 1, 'Novo campo', 'Texto curto'),
    ])
  }

  function adicionarSecao() {
    setCampos((atuais) => [
      ...atuais,
      campoNovo(Math.max(0, ...atuais.map((campo) => campo.id)) + 1, 'Nova seção', 'secao'),
    ])
  }

  function removerCampo(id: number) {
    setCampos((atuais) => atuais.filter((campo) => campo.id !== id))
  }

  function moverCampo(indice: number, direcao: -1 | 1) {
    setCampos((atuais) => {
      const destino = indice + direcao
      if (destino < 0 || destino >= atuais.length) return atuais
      const copia = [...atuais]
      const [item] = copia.splice(indice, 1)
      copia.splice(destino, 0, item)
      return copia
    })
  }

  function duplicarCampo(indice: number) {
    setCampos((atuais) => {
      const original = atuais[indice]
      if (!original) return atuais
      const copia: CampoUI = {
        ...original,
        id: Math.max(0, ...atuais.map((campo) => campo.id)) + 1,
        label: `${original.label} (cópia)`.slice(0, 160),
      }
      const proximos = [...atuais]
      proximos.splice(indice + 1, 0, copia)
      return proximos
    })
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (salvando) return
    setErro(null)
    if (!nome.trim()) {
      setErro('Informe um nome para o modelo.')
      return
    }
    for (const [indice, campo] of campos.entries()) {
      const posicao = indice + 1
      if (!campo.label.trim()) {
        setErro(`Informe o rótulo do item ${posicao}.`)
        return
      }
      if (campo.type === 'secao') continue
      const tipo = normalizarTipo(campo.type)
      if (tipoComOpcoes(tipo)) {
        const opcoes = campo.opcoes.split(/[,\n;]/).map((item) => item.trim()).filter(Boolean)
        if (opcoes.length === 0) {
          setErro(`Informe ao menos uma opção no campo "${campo.label || 'sem rótulo'}".`)
          return
        }
      }
      if (tipoNumerico(tipo)) {
        const minimo = numeroOuUndefined(campo.minimo)
        const maximo = numeroOuUndefined(campo.maximo)
        if (minimo !== undefined && maximo !== undefined && minimo > maximo) {
          setErro(`O valor mínimo não pode ser maior que o máximo em "${campo.label}".`)
          return
        }
      }
      const minChars = numeroOuUndefined(campo.minCaracteres)
      const maxChars = numeroOuUndefined(campo.maxCaracteres)
      if (minChars !== undefined && maxChars !== undefined && minChars > maxChars) {
        setErro(`O mínimo de caracteres não pode ser maior que o máximo em "${campo.label}".`)
        return
      }
    }
    setSalvando(true)
    try {
      const camposApi = campos.map((campo) => {
        const tipo = normalizarTipo(campo.type)
        const base: Record<string, unknown> = {
          id: campo.id,
          rotulo: campo.label.trim(),
          tipo,
          obrigatorio: tipo === 'secao' ? false : campo.required,
        }
        if (tipoComOpcoes(tipo)) {
          base.opcoes = campo.opcoes
            .split(/[,\n;]/)
            .map((item) => item.trim())
            .filter(Boolean)
        }
        if (tipo !== 'secao') {
          if (campo.dica.trim()) base.dica = campo.dica.trim()
          if (campo.placeholder.trim()) base.placeholder = campo.placeholder.trim()
          if (campo.valorPadrao.trim()) base.valorPadrao = campo.valorPadrao.trim()
          if (campo.largura) base.largura = campo.largura
          if (tipoNumerico(tipo)) {
            const minimo = numeroOuUndefined(campo.minimo)
            const maximo = numeroOuUndefined(campo.maximo)
            if (minimo !== undefined) base.minimo = minimo
            if (maximo !== undefined) base.maximo = maximo
            if (campo.unidade.trim()) base.unidade = campo.unidade.trim()
          }
          if (tipo === 'Texto curto' || tipo === 'Texto longo') {
            const minChars = numeroOuUndefined(campo.minCaracteres)
            const maxChars = numeroOuUndefined(campo.maxCaracteres)
            if (minChars !== undefined) base.minCaracteres = Math.floor(minChars)
            if (maxChars !== undefined) base.maxCaracteres = Math.floor(maxChars)
          }
        }
        return base
      })
      const resposta = await fetch(
        editando ? `/api/v1/modelos/${encodeURIComponent(modeloId!)}` : '/api/v1/modelos',
        {
          method: editando ? 'PATCH' : 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            nome: nome.trim(),
            descricao: descricao.trim(),
            categoria: categoria.trim() || 'Personalizado',
            campos: camposApi,
          }),
        },
      )
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) {
        throw new Error(
          corpo.erro ??
            (editando ? 'Não foi possível salvar as alterações.' : 'Não foi possível salvar o modelo.'),
        )
      }
      router.push('/modelos')
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o modelo.')
    } finally {
      setSalvando(false)
    }
  }

  const totalCampos = campos.filter((campo) => campo.type !== 'secao').length
  const totalSecoes = campos.filter((campo) => campo.type === 'secao').length

  if (dadosPlano && !dadosPlano.plano.recursos.modelosPersonalizados) {
    return (
      <main className="product-page">
        <header className="product-page-header">
          <div>
            <p className="product-eyebrow">Construtor técnico de modelos</p>
            <h1>Modelos personalizados nos planos pagos</h1>
            <p>
              O plano Gratuito permite usar somente os modelos prontos. Criar ou editar modelos
              personalizados fica disponível nos planos pagos (em desenvolvimento).
            </p>
          </div>
          <div className="product-actions">
            <Link href="/modelos" className="product-button">Ver modelos prontos</Link>
          </div>
        </header>
        <section className="product-card">
          <p className="product-help">
            Você pode usar os modelos prontos agora mesmo em <strong>Novo laudo</strong>, sem
            precisar criar um modelo próprio.
          </p>
          <div className="product-actions" style={{ marginTop: 14 }}>
            <Link href="/visitas/nova" className="product-button product-button-primary">
              <Icon name="plus" size={16} /> Criar laudo com modelo pronto
            </Link>
            <Link href="/planos" className="product-button">Ver planos</Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Construtor técnico de modelos</p>
          <h1>{editando ? 'Editar modelo' : 'Novo modelo'}</h1>
          <p>
            {editando
              ? 'Ajuste campos, regras e seções. Laudos já emitidos mantêm a cópia das informações registradas.'
              : 'Monte a estrutura do documento com tipos de campo, validações, ajuda e ordem personalizada. O modelo fica disponível na organização e pode ser compartilhado por link.'}
          </p>
        </div>
        <div className="product-actions">
          <Link href="/modelos" className="product-button">Voltar aos modelos</Link>
        </div>
      </header>

      {erro && <p className="product-disabled-note" role="alert">{erro}</p>}

      {carregando ? (
        <section className="product-card" aria-busy="true"><p>Carregando modelo.</p></section>
      ) : (
        <form onSubmit={(evento) => void salvar(evento)}>
          <section className="product-card">
            <div className="product-section-heading">
              <div>
                <h2>Identificação do modelo</h2>
                <p>Nome, categoria e descrição ajudam a organizar e compartilhar o modelo.</p>
              </div>
              <span className="product-status">{totalSecoes} seção(ões) · {totalCampos} campo(s)</span>
            </div>
            <div className="product-form-grid">
              <div className="product-field">
                <label htmlFor="template-title">Nome do modelo</label>
                <input
                  id="template-title"
                  className="product-input"
                  value={nome}
                  onChange={(evento) => setNome(evento.target.value)}
                  maxLength={120}
                  required
                />
              </div>
              <div className="product-field">
                <label htmlFor="template-category">Categoria</label>
                <input
                  id="template-category"
                  className="product-input"
                  list="template-category-list"
                  value={categoria}
                  onChange={(evento) => setCategoria(evento.target.value)}
                  maxLength={60}
                  placeholder="Ex.: Técnico, Saúde, Serviços"
                />
                <datalist id="template-category-list">
                  {CATEGORIAS_SUGERIDAS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>
              <div className="product-field product-field-full">
                <label htmlFor="template-description">Descrição (opcional)</label>
                <textarea
                  id="template-description"
                  className="product-textarea"
                  rows={2}
                  value={descricao}
                  onChange={(evento) => setDescricao(evento.target.value)}
                  maxLength={300}
                  placeholder="Ex.: Vistoria de imóvel para locação com registro do estado de conservação."
                />
              </div>
            </div>
          </section>

          <section className="product-card" style={{ marginTop: 14 }}>
            <div className="product-section-heading">
              <div>
                <h2>Campos e seções</h2>
                <p>
                  Reordene, duplique e configure cada campo. Abra “Configurações avançadas” para ajuda,
                  valor padrão, largura e validações.
                </p>
              </div>
              <span className="product-status">{totalCampos} campos</span>
            </div>

            <div className="product-builder-fields">
              {campos.length === 0 && (
                <p className="product-help">Nenhum item ainda. Adicione um campo ou uma seção abaixo.</p>
              )}
              {campos.map((campo, index) => {
                const tipo = normalizarTipo(campo.type)
                const ehSecao = tipo === 'secao'
                const numerico = tipoNumerico(tipo)
                const texto = tipo === 'Texto curto' || tipo === 'Texto longo'
                const comOpcoes = tipoComOpcoes(tipo)
                return (
                  <div className="builder-field-card" key={campo.id}>
                    <div className="builder-field-head">
                      <span className="product-builder-grip" aria-hidden="true">
                        <Icon name={ehSecao ? 'blocks' : 'grip-vertical'} size={17} />
                      </span>
                      <span className="product-builder-index">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="builder-type-tag">{ehSecao ? 'Seção' : tipo}</span>
                      <div className="builder-field-actions">
                        <button
                          type="button"
                          className="product-icon-button"
                          aria-label={`Mover ${campo.label || 'item'} para cima`}
                          title="Mover para cima"
                          onClick={() => moverCampo(index, -1)}
                          disabled={index === 0}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="product-icon-button"
                          aria-label={`Mover ${campo.label || 'item'} para baixo`}
                          title="Mover para baixo"
                          onClick={() => moverCampo(index, 1)}
                          disabled={index === campos.length - 1}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="product-icon-button"
                          aria-label={`Duplicar ${campo.label || 'item'}`}
                          title="Duplicar campo"
                          onClick={() => duplicarCampo(index)}
                        >
                          <Icon name="copy" size={14} />
                        </button>
                        <button
                          type="button"
                          className="product-icon-button"
                          aria-label={`Remover ${campo.label || 'item'}`}
                          title="Remover"
                          onClick={() => removerCampo(campo.id)}
                        >
                          <Icon name="trash-2" size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="builder-field-grid">
                      <div className="product-field">
                        <label htmlFor={`builder-field-${campo.id}`}>
                          {ehSecao ? 'Título da seção' : 'Rótulo do campo'}
                        </label>
                        <input
                          id={`builder-field-${campo.id}`}
                          className="product-input"
                          value={campo.label}
                          maxLength={160}
                          onChange={(evento) =>
                            atualizarCampo(campo.id, { label: evento.target.value })
                          }
                        />
                      </div>

                      {!ehSecao && (
                        <div className="product-field">
                          <label htmlFor={`builder-type-${campo.id}`}>Tipo do campo</label>
                          <select
                            id={`builder-type-${campo.id}`}
                            className="product-select"
                            value={campo.type}
                            onChange={(evento) =>
                              atualizarCampo(campo.id, { type: evento.target.value })
                            }
                          >
                            {TIPOS_DE_CAMPO.map((opcao) => (
                              <option key={opcao} value={opcao}>
                                {opcao}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {comOpcoes && (
                        <div className="product-field product-field-full">
                          <label htmlFor={`builder-options-${campo.id}`}>
                            Opções (separadas por vírgula)
                          </label>
                          <textarea
                            id={`builder-options-${campo.id}`}
                            className="product-textarea"
                            rows={2}
                            value={campo.opcoes}
                            placeholder="Ex.: Bom, Regular, Ruim"
                            onChange={(evento) =>
                              atualizarCampo(campo.id, { opcoes: evento.target.value })
                            }
                          />
                        </div>
                      )}
                    </div>

                    {!ehSecao && (
                      <>
                        <label className="product-builder-required">
                          <input
                            type="checkbox"
                            checked={campo.required}
                            onChange={(evento) =>
                              atualizarCampo(campo.id, { required: evento.target.checked })
                            }
                          />{' '}
                          Campo obrigatório
                        </label>

                        <details className="builder-advanced">
                          <summary>Configurações avançadas</summary>
                          <div className="builder-field-grid">
                            <div className="product-field">
                              <label htmlFor={`builder-help-${campo.id}`}>Texto de ajuda</label>
                              <input
                                id={`builder-help-${campo.id}`}
                                className="product-input"
                                value={campo.dica}
                                maxLength={300}
                                placeholder="Aparece abaixo do campo no laudo"
                                onChange={(evento) =>
                                  atualizarCampo(campo.id, { dica: evento.target.value })
                                }
                              />
                            </div>
                            <div className="product-field">
                              <label htmlFor={`builder-placeholder-${campo.id}`}>Placeholder</label>
                              <input
                                id={`builder-placeholder-${campo.id}`}
                                className="product-input"
                                value={campo.placeholder}
                                maxLength={120}
                                onChange={(evento) =>
                                  atualizarCampo(campo.id, { placeholder: evento.target.value })
                                }
                              />
                            </div>
                            <div className="product-field">
                              <label htmlFor={`builder-default-${campo.id}`}>Valor padrão</label>
                              <input
                                id={`builder-default-${campo.id}`}
                                className="product-input"
                                value={campo.valorPadrao}
                                maxLength={500}
                                onChange={(evento) =>
                                  atualizarCampo(campo.id, { valorPadrao: evento.target.value })
                                }
                              />
                            </div>
                            <div className="product-field">
                              <label htmlFor={`builder-width-${campo.id}`}>Largura no formulário</label>
                              <select
                                id={`builder-width-${campo.id}`}
                                className="product-select"
                                value={campo.largura}
                                onChange={(evento) =>
                                  atualizarCampo(campo.id, {
                                    largura: evento.target.value as CampoUI['largura'],
                                  })
                                }
                              >
                                <option value="">Automática</option>
                                <option value="meia">Meia coluna</option>
                                <option value="inteira">Linha inteira</option>
                              </select>
                            </div>

                            {numerico && (
                              <>
                                <div className="product-field">
                                  <label htmlFor={`builder-min-${campo.id}`}>Valor mínimo</label>
                                  <input
                                    id={`builder-min-${campo.id}`}
                                    className="product-input"
                                    inputMode="decimal"
                                    value={campo.minimo}
                                    onChange={(evento) =>
                                      atualizarCampo(campo.id, { minimo: evento.target.value })
                                    }
                                  />
                                </div>
                                <div className="product-field">
                                  <label htmlFor={`builder-max-${campo.id}`}>Valor máximo</label>
                                  <input
                                    id={`builder-max-${campo.id}`}
                                    className="product-input"
                                    inputMode="decimal"
                                    value={campo.maximo}
                                    onChange={(evento) =>
                                      atualizarCampo(campo.id, { maximo: evento.target.value })
                                    }
                                  />
                                </div>
                                <div className="product-field">
                                  <label htmlFor={`builder-unit-${campo.id}`}>Unidade</label>
                                  <input
                                    id={`builder-unit-${campo.id}`}
                                    className="product-input"
                                    value={campo.unidade}
                                    maxLength={20}
                                    placeholder="Ex.: kg, m², %, R$"
                                    onChange={(evento) =>
                                      atualizarCampo(campo.id, { unidade: evento.target.value })
                                    }
                                  />
                                </div>
                              </>
                            )}

                            {texto && (
                              <>
                                <div className="product-field">
                                  <label htmlFor={`builder-minchars-${campo.id}`}>
                                    Mínimo de caracteres
                                  </label>
                                  <input
                                    id={`builder-minchars-${campo.id}`}
                                    className="product-input"
                                    type="number"
                                    min={0}
                                    max={5000}
                                    value={campo.minCaracteres}
                                    onChange={(evento) =>
                                      atualizarCampo(campo.id, {
                                        minCaracteres: evento.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="product-field">
                                  <label htmlFor={`builder-maxchars-${campo.id}`}>
                                    Máximo de caracteres
                                  </label>
                                  <input
                                    id={`builder-maxchars-${campo.id}`}
                                    className="product-input"
                                    type="number"
                                    min={1}
                                    max={5000}
                                    value={campo.maxCaracteres}
                                    onChange={(evento) =>
                                      atualizarCampo(campo.id, {
                                        maxCaracteres: evento.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </>
                            )}
                          </div>
                        </details>
                      </>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="product-actions" style={{ marginTop: 12 }}>
              <button type="button" className="product-button" onClick={adicionarCampo}>
                <Icon name="plus" size={15} /> Adicionar campo
              </button>
              <button type="button" className="product-button" onClick={adicionarSecao}>
                <Icon name="blocks" size={15} /> Adicionar seção
              </button>
            </div>
          </section>

          <section className="product-card" style={{ marginTop: 14 }}>
            <h2>Prévia do formulário</h2>
            <div className="product-reader-section">
              <h2>{nome.trim() || 'Sem título'}</h2>
              {descricao.trim() && <p className="product-help">{descricao.trim()}</p>}
              {campos.length === 0 ? (
                <p className="product-help">Adicione campos para visualizar o formulário.</p>
              ) : (
                campos.map((campo) => {
                  const tipo = normalizarTipo(campo.type)
                  if (tipo === 'secao') {
                    return (
                      <h3 key={campo.id} style={{ marginTop: 16 }}>
                        {campo.label || 'Seção sem título'}
                      </h3>
                    )
                  }
                  const opcoes = campo.opcoes
                    .split(/[,\n;]/)
                    .map((item) => item.trim())
                    .filter(Boolean)
                  const detalhes = [
                    tipo,
                    campo.required ? 'obrigatório' : 'opcional',
                    campo.largura === 'inteira'
                      ? 'linha inteira'
                      : campo.largura === 'meia'
                        ? 'meia coluna'
                        : null,
                    tipoNumerico(tipo) && campo.minimo.trim() ? `mín. ${campo.minimo}` : null,
                    tipoNumerico(tipo) && campo.maximo.trim() ? `máx. ${campo.maximo}` : null,
                    campo.unidade.trim() ? `unidade: ${campo.unidade.trim()}` : null,
                    campo.maxCaracteres.trim() ? `até ${campo.maxCaracteres} caracteres` : null,
                  ].filter(Boolean)
                  return (
                    <div className="builder-preview-field" key={campo.id}>
                      <strong>
                        {campo.label || 'Campo sem rótulo'}
                        {campo.required ? ' *' : ''}
                      </strong>
                      <small>{detalhes.join(' · ')}</small>
                      {campo.placeholder.trim() && (
                        <small>Placeholder: {campo.placeholder.trim()}</small>
                      )}
                      {campo.valorPadrao.trim() && (
                        <small>Valor padrão: {campo.valorPadrao.trim()}</small>
                      )}
                      {campo.dica.trim() && <small>Ajuda: {campo.dica.trim()}</small>}
                      {tipoComOpcoes(tipo) && opcoes.length > 0 && (
                        <div className="builder-preview-options">
                          {opcoes.map((opcao) => (
                            <span key={opcao}>{opcao}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
            <div className="product-actions" style={{ marginTop: 16 }}>
              <Link href="/modelos" className="product-button">Cancelar</Link>
              <button
                type="submit"
                className="product-button product-button-primary"
                disabled={salvando || !nome.trim()}
              >
                {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Salvar modelo'}
              </button>
            </div>
          </section>
        </form>
      )}
    </main>
  )
}

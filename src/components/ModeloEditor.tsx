'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

import Icon from '@/components/Icon'

type Campo = {
  id: number
  label: string
  type: string
  required: boolean
}

const TIPOS = [
  'Texto curto',
  'Texto longo',
  'Número',
  'Data e hora',
  'Seleção',
  'Sim / não',
  'Anexo',
  'Assinatura',
]

const CAMPOS_INICIAIS: Campo[] = [
  { id: 1, label: 'Identificação do responsável', type: 'Texto curto', required: true },
  { id: 2, label: 'Data e horário', type: 'Data e hora', required: true },
  { id: 3, label: 'Descrição dos fatos', type: 'Texto longo', required: true },
]

export default function ModeloEditor() {
  const router = useRouter()
  const [nome, setNome] = useState('Novo modelo de laudo')
  const [campos, setCampos] = useState<Campo[]>(CAMPOS_INICIAIS)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  function atualizarCampo(id: number, patch: Partial<Campo>) {
    setCampos((atuais) => atuais.map((campo) => (campo.id === id ? { ...campo, ...patch } : campo)))
  }

  function adicionarCampo() {
    setCampos((atuais) => [
      ...atuais,
      {
        id: Math.max(0, ...atuais.map((campo) => campo.id)) + 1,
        label: 'Novo campo',
        type: 'Texto curto',
        required: false,
      },
    ])
  }

  function adicionarSecao() {
    setCampos((atuais) => [
      ...atuais,
      {
        id: Math.max(0, ...atuais.map((campo) => campo.id)) + 1,
        label: 'Nova seção',
        type: 'secao',
        required: false,
      },
    ])
  }

  function removerCampo(id: number) {
    setCampos((atuais) => atuais.filter((campo) => campo.id !== id))
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (salvando) return
    setErro(null)
    if (!nome.trim()) {
      setErro('Informe um nome para o modelo.')
      return
    }
    setSalvando(true)
    try {
      const resposta = await fetch('/api/v1/modelos', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          nome: nome.trim(),
          campos: campos.map((campo) => ({
            id: campo.id,
            rotulo: campo.label.trim() || 'Campo sem rótulo',
            tipo: campo.type,
            obrigatorio: campo.type === 'secao' ? false : campo.required,
          })),
        }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível salvar o modelo.')
      router.push('/modelos')
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o modelo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Construtor de formulários</p>
          <h1>Novo modelo</h1>
          <p>Monte a estrutura do documento. O modelo salvo fica disponível na organização.</p>
        </div>
        <div className="product-actions">
          <Link href="/modelos" className="product-button">Voltar aos modelos</Link>
        </div>
      </header>

      {erro && <p className="product-disabled-note" role="alert">{erro}</p>}

      <form onSubmit={(evento) => void salvar(evento)}>
        <section className="product-card">
          <div className="product-form-grid">
            <div className="product-field product-field-full">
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
          </div>
        </section>

        <section className="product-card" style={{ marginTop: 14 }}>
          <div className="product-section-heading">
            <div>
              <h2>Campos e seções</h2>
              <p>Adicione seções para dividir o formulário e configure cada campo.</p>
            </div>
            <span className="product-status">{campos.filter((campo) => campo.type !== 'secao').length} campos</span>
          </div>
          <div className="product-builder-fields">
            {campos.map((campo, index) => (
              <div className="product-builder-field" key={campo.id}>
                <span className="product-builder-grip">
                  <Icon name={campo.type === 'secao' ? 'blocks' : 'grip-vertical'} size={17} />
                </span>
                <div className="product-field">
                  <label htmlFor={`builder-field-${campo.id}`}>
                    {campo.type === 'secao' ? 'Título da seção' : 'Rótulo do campo'}
                  </label>
                  <input
                    id={`builder-field-${campo.id}`}
                    className="product-input"
                    value={campo.label}
                    onChange={(evento) => atualizarCampo(campo.id, { label: evento.target.value })}
                  />
                </div>
                {campo.type !== 'secao' && (
                  <>
                    <div className="product-field">
                      <label htmlFor={`builder-type-${campo.id}`}>Tipo</label>
                      <select
                        id={`builder-type-${campo.id}`}
                        className="product-select"
                        value={campo.type}
                        onChange={(evento) => atualizarCampo(campo.id, { type: evento.target.value })}
                      >
                        {TIPOS.map((tipo) => (
                          <option key={tipo}>{tipo}</option>
                        ))}
                      </select>
                    </div>
                    <label className="product-builder-required">
                      <input
                        type="checkbox"
                        checked={campo.required}
                        onChange={(evento) => atualizarCampo(campo.id, { required: evento.target.checked })}
                      />{' '}
                      Obrigatório
                    </label>
                  </>
                )}
                <button
                  type="button"
                  className="product-icon-button"
                  aria-label={`Remover ${campo.label || 'item'}`}
                  onClick={() => removerCampo(campo.id)}
                >
                  <Icon name="trash-2" size={16} />
                </button>
                <span className="product-builder-index">{String(index + 1).padStart(2, '0')}</span>
              </div>
            ))}
          </div>
          <div className="product-actions">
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
            {campos.length === 0 ? (
              <p className="product-help">Adicione campos para visualizar o formulário.</p>
            ) : (
              campos.map((campo) =>
                campo.type === 'secao' ? (
                  <h3 key={campo.id} style={{ marginTop: 16 }}>{campo.label || 'Seção sem título'}</h3>
                ) : (
                  <div className="product-preview-field" key={campo.id}>
                    <strong>{campo.label || 'Campo sem rótulo'}{campo.required ? ' *' : ''}</strong>
                    <span>{campo.type}</span>
                  </div>
                ),
              )
            )}
          </div>
          <div className="product-actions" style={{ marginTop: 16 }}>
            <Link href="/modelos" className="product-button">Cancelar</Link>
            <button
              type="submit"
              className="product-button product-button-primary"
              disabled={salvando || !nome.trim()}
            >
              {salvando ? 'Salvando…' : 'Salvar modelo'}
            </button>
          </div>
        </section>
      </form>
    </main>
  )
}

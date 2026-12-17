'use client'

import Link from 'next/link'
import Icon from '@/components/Icon'
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'

import AssinaturaCanvas from '@/components/AssinaturaCanvas'
import { useToast } from '@/components/ToastProvider'
import { useT } from '@/lib/i18n/useT'
import { PREFIXO_MODELO_PRONTO } from '@/lib/modelos/prontos'
import {
  montarCamposExtras,
  normalizarCamposModelo,
  type CampoModelo,
} from '@/lib/modelos/tipos'
import { usePlano } from '@/lib/saas/usePlano'
import { reduzirFoto } from '@/lib/offline/fotos'
import { excedeLimite, TAMANHO_MAXIMO_MIDIA } from '@/lib/offline/imagem'
import type * as FilaOffline from '@/lib/offline/queue'
import { proximoRascunho, rascunhoVazio, type RascunhoVisita } from '@/lib/offline/rascunho'
import { executarOtimista } from '@/lib/ui/acao-otimista'

type Modelo = {
  id: string
  nome: string
  campos: CampoModelo[]
  origem: 'salvo' | 'pronto'
}
type FotoSelecionada = RascunhoVisita['fotos'][number]
type Entrega = Awaited<ReturnType<typeof FilaOffline.entregasSalvas>>[number]
type ResultadoSync = Awaited<ReturnType<typeof FilaOffline.sincronizarFila>>

const LIMITE_MB = Math.round(TAMANHO_MAXIMO_MIDIA / 1024 / 1024)

export default function NovaVisitaPage() {
  const t = useT()
  const { avisar } = useToast()
  const { dados: dadosPlano, recarregar: recarregarPlano } = usePlano()
  const [clientId, setClientId] = useState('')
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [rascunho, setRascunho] = useState<RascunhoVisita>(() => rascunhoVazio())
  const [modelos, setModelos] = useState<Modelo[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [pendentes, setPendentes] = useState(0)
  const [entregas, setEntregas] = useState<Entrega[]>([])
  const [resultado, setResultado] = useState<ResultadoSync | null>(null)

  const { cliente, tipo, observacoes, modeloId, valoresCampos, fotos, assinatura, assinaturaChave } = rascunho
  const modeloSelecionado = modelos.find((modelo) => modelo.id === modeloId)
  const camposModelo = modeloSelecionado?.campos ?? []
  const limiteLaudosDia = dadosPlano?.plano.recursos.limiteLaudosDia ?? null
  const laudosUsadosHoje = dadosPlano?.uso?.laudosCriadosHoje ?? 0
  const cotaEsgotada =
    limiteLaudosDia !== null && laudosUsadosHoje + pendentes >= limiteLaudosDia
  const modelosPersonalizados = dadosPlano?.plano.recursos.modelosPersonalizados !== false

  const atualizarEstado = useCallback(async (tenant: string) => {
    const { pendenciasRestantes, entregasSalvas } = await import('@/lib/offline/queue')
    setPendentes(await pendenciasRestantes(tenant))
    setEntregas(await entregasSalvas(tenant))
  }, [])

  const carregarModelos = useCallback(async () => {
    try {
      const resposta = await fetch('/api/v1/modelos')
      if (!resposta.ok) {
        return
      }
      const corpo = (await resposta.json()) as {
        modelos?: Array<{ id: string; nome: string; campos?: unknown }>
        prontos?: Array<{ id: string; nome: string; campos?: unknown }>
      }
      const salvos = (Array.isArray(corpo.modelos) ? corpo.modelos : []).map((modelo) => ({
        id: modelo.id,
        nome: modelo.nome,
        campos: normalizarCamposModelo(modelo.campos),
        origem: 'salvo' as const,
      }))
      const prontos = (Array.isArray(corpo.prontos) ? corpo.prontos : []).map((modelo) => ({
        id: `${PREFIXO_MODELO_PRONTO}${modelo.id}`,
        nome: modelo.nome,
        campos: normalizarCamposModelo(modelo.campos),
        origem: 'pronto' as const,
      }))
      // No plano Gratuito a API devolve `modelos` vazio e só os prontos; nos
      // planos pagos os dois grupos ficam disponíveis diretamente.
      setModelos([...salvos, ...prontos])
    } catch {
      // Modelos são opcionais: o técnico pode digitar o tipo manualmente.
    }
  }, [])

  const carregarSessao = useCallback(async () => {
    try {
      const resposta = await fetch('/api/v1/sessao')
      if (!resposta.ok) {
        setErro(t('visitaErroSessao'))
        return
      }
      const corpo = (await resposta.json()) as { empresaId: string }
      if (corpo.empresaId) {
        setEmpresaId(corpo.empresaId)
      } else {
        setErro(t('visitaErroEmpresa'))
      }
    } catch {
      setErro(t('visitaErroEmpresa'))
    }
  }, [t])

  const sincronizar = useCallback(async () => {
    if (!empresaId) {
      return
    }
    setErro(null)
    setMensagem(null)
    avisar(t('visitaEnviando'), 'info')

    await executarOtimista({
      aplicar: () => pendentes,
      executar: async () => {
        const { sincronizarFila } = await import('@/lib/offline/queue')
        const obtido = await sincronizarFila(empresaId)
        setResultado(obtido)
        await atualizarEstado(empresaId)
        return obtido
      },
      desfazer: (anterior) => setPendentes(anterior),
      aoSucesso: (valor) => {
        const obtido = valor as ResultadoSync
        if (obtido.enviadas > 0) {
          const texto = t('visitaEnviadasToast', { n: obtido.enviadas })
          setMensagem(texto)
          avisar(texto)
          recarregarPlano?.()
        }
        const avisos: string[] = []
        if (obtido.errosTamanho > 0) {
          avisos.push(t('visitaAvisoTamanho', { n: obtido.errosTamanho, limite: LIMITE_MB }))
        }
        if (obtido.falhas > 0) {
          avisos.push(obtido.mensagemPlano ?? t('visitaAvisoFalhas', { n: obtido.falhas }))
        }
        if (avisos.length > 0) {
          setErro(avisos.join(' '))
          avisar(avisos.join(' '), 'erro')
        }
      },
      aoErro: () => {
        const texto = t('visitaErroSync')
        setErro(texto)
        avisar(texto, 'erro')
      },
    })
  }, [empresaId, pendentes, atualizarEstado, avisar, t, recarregarPlano])

  useEffect(() => {
    // UUIDv4 gerado no navegador: chave de idempotência da visita (RF-08).
    setClientId(crypto.randomUUID())
    void carregarSessao()
    void carregarModelos()
  }, [carregarSessao, carregarModelos])

  useEffect(() => {
    // Preseleciona um modelo pronto quando o usuário veio de /modelos ou de
    // um link "Usar no novo laudo" (`?modelo=pronto:<id>`).
    if (modelos.length === 0 || typeof window === 'undefined') return
    const param = new URLSearchParams(window.location.search).get('modelo')
    if (!param) return
    const modelo = modelos.find((item) => item.id === param)
    if (!modelo) return
    setRascunho((atual) => {
      if (atual.modeloId) return atual
      const valoresIniciais: Record<string, string> = {}
      for (const campo of modelo.campos) {
        if (campo.tipo !== 'secao' && campo.valorPadrao) {
          valoresIniciais[String(campo.id)] = campo.valorPadrao
        }
      }
      return { ...atual, modeloId: param, valoresCampos: valoresIniciais }
    })
  }, [modelos])

  useEffect(() => {
    // Fila e links só são lidos quando o tenant é conhecido: nunca mostramos
    // pendências/links de outra conta num aparelho compartilhado.
    if (empresaId) {
      void atualizarEstado(empresaId)
    }
  }, [empresaId, atualizarEstado])

  useEffect(() => {
    const aoFicarOnline = () => {
      void sincronizar()
    }
    window.addEventListener('online', aoFicarOnline)
    return () => window.removeEventListener('online', aoFicarOnline)
  }, [sincronizar])

  async function aoSelecionarFotos(event: ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(event.target.files ?? [])
    event.target.value = '' // permite selecionar o mesmo arquivo novamente
    if (arquivos.length === 0) {
      return
    }
    setErro(null)
    try {
      const reduzidas: FotoSelecionada[] = []
      for (const arquivo of arquivos) {
        if (!arquivo.type.startsWith('image/')) {
          throw new Error(t('visitaErroImagem', { nome: arquivo.name }))
        }
        const capturadoEm = new Date()
        const blob = await reduzirFoto(arquivo)
        reduzidas.push({ blob, capturadoEm, nome: arquivo.name })
      }
      setRascunho((atual) => ({ ...atual, fotos: [...atual.fotos, ...reduzidas] }))
    } catch (falha) {
      const texto = falha instanceof Error ? falha.message : t('visitaErroSalvar')
      setErro(texto)
      avisar(texto, 'erro')
    }
  }

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro(null)
    setMensagem(null)

    if (!empresaId) {
      setErro(t('visitaAguarde'))
      return
    }

    if (cotaEsgotada && limiteLaudosDia !== null) {
      const texto = t('visitaPlanoLimiteAtingido', { limite: limiteLaudosDia })
      setErro(texto)
      avisar(texto, 'erro')
      return
    }

    const id = clientId || crypto.randomUUID()
    const tipoFinal = tipo.trim() || modelos.find((modelo) => modelo.id === modeloId)?.nome.trim() || ''
    if (!cliente.trim()) {
      setErro(t('visitaErroCliente'))
      return
    }
    if (!tipoFinal) {
      setErro(t('visitaErroTipo'))
      return
    }
    for (const campo of camposModelo) {
      if (campo.tipo === 'secao' || campo.tipo === 'Anexo' || campo.tipo === 'Assinatura') continue
      if (campo.obrigatorio && !(valoresCampos[String(campo.id)] ?? '').trim()) {
        setErro(`Preencha o campo obrigatório: ${campo.rotulo}`)
        return
      }
    }
    const camposExtras = montarCamposExtras(camposModelo, valoresCampos)
    const tamanhos = [...fotos.map((foto) => foto.blob.size), ...(assinatura ? [assinatura.size] : [])]
    if (excedeLimite(tamanhos)) {
      setErro(t('visitaErroTamanho', { limite: LIMITE_MB }))
      return
    }

    const rascunhoAnterior = rascunho
    const clientIdAnterior = clientId
    const pendentesAnteriores = pendentes

    await executarOtimista({
      aplicar: () => {
        // Uma única transição atômica limpa TODOS os campos, inclusive a
        // assinatura, e avança a chave: o canvas remonta em branco e notifica
        // `null`, mantendo pai e componente sincronizados para a próxima visita.
        setRascunho(proximoRascunho(assinaturaChave))
        setClientId(crypto.randomUUID())
        setPendentes((atual) => atual + 1)
        setResultado(null)
        avisar(t('visitaSalva'))
      },
      executar: async () => {
        const { enfileirarVisita } = await import('@/lib/offline/queue')
        await enfileirarVisita(
          {
            clientId: id,
            modeloId: modeloId || undefined,
            dados: {
              cliente: cliente.trim(),
              tipo: tipoFinal,
              observacoes,
              ...(camposExtras.length > 0 ? { camposExtras } : {}),
            },
            capturadoEm: new Date(),
            fotos: fotos.map(({ blob, capturadoEm }) => ({ blob, capturadoEm })),
            assinatura: assinatura ?? undefined,
          },
          empresaId,
        )
        await atualizarEstado(empresaId)
      },
      desfazer: () => {
        setRascunho(rascunhoAnterior)
        setClientId(clientIdAnterior)
        setPendentes(pendentesAnteriores)
      },
      aoErro: () => {
        const texto = t('visitaErroSalvar')
        setErro(texto)
        avisar(texto, 'erro')
      },
    })
  }

  async function copiarLink(entrega: Entrega) {
    await executarOtimista({
      aplicar: () => undefined,
      executar: async () => {
        await navigator.clipboard.writeText(`${window.location.origin}/o/${entrega.token}`)
      },
      aoSucesso: () => avisar(t('visitaCopiado')),
      aoErro: () => {
        const texto = t('visitaErroCopiar')
        setErro(texto)
        avisar(texto, 'erro')
      },
    })
  }

  return (
    <main className="new-visit-page">
      <header className="new-visit-heading">
        <div>
          <p className="eyebrow">{t('homeEyebrow')}</p>
          <h1>{t('visitaTitulo')}</h1>
          <p className="new-visit-subtitle">{t('visitaSubtitulo')}</p>
        </div>
        <div className="new-visit-heading-actions">
          <span className="new-visit-local-badge">
            <span aria-hidden="true" />
            {t('visitaCapturaPronta')}
          </span>
          <Link href="/visitas" className="btn btn-ghost new-visit-history-link">
            {t('historicoTitulo')}
          </Link>
        </div>
      </header>

      <div className="new-visit-layout">
        <form onSubmit={salvar} className="new-visit-form-panel">
          <div className="new-visit-section-heading">
            <div>
              <p className="new-visit-section-kicker">01 / 03</p>
              <h2>{t('visitaTitulo')}</h2>
            </div>
            <span>{t('visitaCamposObrigatorios')}</span>
          </div>

          {limiteLaudosDia !== null && (
            <p
              className={`new-visit-alert ${cotaEsgotada ? 'is-error' : 'is-warning'}`}
              role={cotaEsgotada ? 'alert' : 'status'}
            >
              {cotaEsgotada
                ? t('visitaPlanoLimiteAtingido', { limite: limiteLaudosDia })
                : t('visitaPlanoLimite', { limite: limiteLaudosDia, usados: laudosUsadosHoje + pendentes })}{' '}
              <Link href="/planos" className="new-visit-plan-link">
                {t('visitaPlanoVerPlanos')}
              </Link>
            </p>
          )}

          <div className="new-visit-fields">
            <div className="new-visit-field new-visit-field-wide">
              <label htmlFor="cliente" className="label">
                {t('visitaCliente')}
                <span aria-hidden="true"> *</span>
              </label>
              <input
                id="cliente"
                value={cliente}
                onChange={(event) => setRascunho((atual) => ({ ...atual, cliente: event.target.value }))}
                required
                className="input"
                placeholder={t('visitaClientePlaceholder')}
                autoComplete="organization"
              />
            </div>

            <div className="new-visit-field">
              <label htmlFor="tipo" className="label">
                {t('visitaTipo')}
                <span aria-hidden="true"> *</span>
              </label>
              <input
                id="tipo"
                value={tipo}
                onChange={(event) => setRascunho((atual) => ({ ...atual, tipo: event.target.value }))}
                required={!modeloId}
                className="input"
                placeholder={t('visitaTipoPlaceholder')}
              />
            </div>

            <div className="new-visit-field">
              <label htmlFor="modelo" className="label">
                {t('visitaModelo')}
              </label>
              <select
                id="modelo"
                value={modeloId}
                onChange={(event) => {
                  const novoModelo = modelos.find((modelo) => modelo.id === event.target.value)
                  const valoresIniciais: Record<string, string> = {}
                  for (const campo of novoModelo?.campos ?? []) {
                    if (campo.tipo !== 'secao' && campo.valorPadrao) {
                      valoresIniciais[String(campo.id)] = campo.valorPadrao
                    }
                  }
                  setRascunho((atual) => ({
                    ...atual,
                    modeloId: event.target.value,
                    valoresCampos: valoresIniciais,
                  }))
                }}
                className="select"
              >
                <option value="">{t('visitaSemModelo')}</option>
                {modelos.some((modelo) => modelo.origem === 'salvo') && (
                  <optgroup label={t('visitaModelosSalvos')}>
                    {modelos
                      .filter((modelo) => modelo.origem === 'salvo')
                      .map((modelo) => (
                        <option key={modelo.id} value={modelo.id}>
                          {modelo.nome}
                        </option>
                      ))}
                  </optgroup>
                )}
                {modelos.some((modelo) => modelo.origem === 'pronto') && (
                  <optgroup label={t('visitaModelosProntos')}>
                    {modelos
                      .filter((modelo) => modelo.origem === 'pronto')
                      .map((modelo) => (
                        <option key={modelo.id} value={modelo.id}>
                          {modelo.nome}
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
              <p className="new-visit-field-hint">
                {modelosPersonalizados ? t('visitaModeloDica') : t('visitaModelosProntosAviso')}
              </p>
            </div>

            {camposModelo.map((campo) => {
              if (campo.tipo === 'secao') {
                return (
                  <div key={`secao-${campo.id}`} className="new-visit-field new-visit-field-wide">
                    <h3 className="new-visit-section-kicker">{campo.rotulo}</h3>
                  </div>
                )
              }
              if (campo.tipo === 'Anexo' || campo.tipo === 'Assinatura') return null
              const chave = String(campo.id)
              const idCampo = `campo-modelo-${campo.id}`
              const valor = valoresCampos[chave] ?? ''
              const atualizar = (novo: string) =>
                setRascunho((atual) => ({
                  ...atual,
                  valoresCampos: { ...atual.valoresCampos, [chave]: novo },
                }))
              const largo =
                campo.largura === 'inteira' ||
                (campo.largura !== 'meia' &&
                  (campo.tipo === 'Texto longo' ||
                    campo.tipo === 'Múltipla escolha' ||
                    campo.tipo === 'Coordenadas'))
              const opcoes = campo.opcoes ?? []
              const rotulo = (
                <>
                  {campo.rotulo}
                  {campo.obrigatorio && <span aria-hidden="true"> *</span>}
                </>
              )
              const comum = {
                value: valor,
                required: campo.obrigatorio,
                placeholder: campo.placeholder,
                className: 'input',
              }
              const numeroStep =
                campo.tipo === 'Moeda (R$)' ? '0.01' : campo.tipo === 'Percentual' ? '0.1' : 'any'

              if (campo.tipo === 'Múltipla escolha') {
                const selecionadas = new Set(valor.split(';').map((item) => item.trim()).filter(Boolean))
                const alternar = (opcao: string, marcado: boolean) => {
                  const proximas = new Set(selecionadas)
                  if (marcado) proximas.add(opcao)
                  else proximas.delete(opcao)
                  atualizar(Array.from(proximas).join('; '))
                }
                return (
                  <fieldset key={chave} className="new-visit-field new-visit-field-wide">
                    <legend className="label">{rotulo}</legend>
                    <div className="product-actions">
                      {opcoes.map((opcao) => (
                        <label key={opcao} className="product-builder-required">
                          <input
                            type="checkbox"
                            checked={selecionadas.has(opcao)}
                            onChange={(event) => alternar(opcao, event.target.checked)}
                          />{' '}
                          {opcao}
                        </label>
                      ))}
                    </div>
                    {campo.dica && <p className="new-visit-field-hint">{campo.dica}</p>}
                  </fieldset>
                )
              }

              return (
                <div
                  key={chave}
                  className={`new-visit-field${largo ? ' new-visit-field-wide' : ''}`}
                >
                  <label htmlFor={idCampo} className="label">
                    {rotulo}
                  </label>
                  {campo.tipo === 'Texto longo' ? (
                    <textarea
                      id={idCampo}
                      value={valor}
                      onChange={(event) => atualizar(event.target.value)}
                      required={campo.obrigatorio}
                      rows={3}
                      minLength={campo.minCaracteres}
                      maxLength={campo.maxCaracteres ?? 5000}
                      placeholder={campo.placeholder}
                      className="textarea"
                    />
                  ) : campo.tipo === 'Seleção' ? (
                    <select
                      id={idCampo}
                      value={valor}
                      onChange={(event) => atualizar(event.target.value)}
                      required={campo.obrigatorio}
                      className="select"
                    >
                      <option value="">Selecione…</option>
                      {opcoes.map((opcao) => (
                        <option key={opcao} value={opcao}>
                          {opcao}
                        </option>
                      ))}
                    </select>
                  ) : campo.tipo === 'Sim / não' ? (
                    <select
                      id={idCampo}
                      value={valor}
                      onChange={(event) => atualizar(event.target.value)}
                      required={campo.obrigatorio}
                      className="select"
                    >
                      <option value="">Selecione…</option>
                      <option value="Sim">Sim</option>
                      <option value="Não">Não</option>
                    </select>
                  ) : campo.tipo === 'Escala 0-10' ? (
                    <select
                      id={idCampo}
                      value={valor}
                      onChange={(event) => atualizar(event.target.value)}
                      required={campo.obrigatorio}
                      className="select"
                    >
                      <option value="">Selecione…</option>
                      {Array.from({ length: 11 }, (_, numero) => String(numero)).map((numero) => (
                        <option key={numero} value={numero}>
                          {numero}
                        </option>
                      ))}
                    </select>
                  ) : campo.tipo === 'Número' ||
                    campo.tipo === 'Moeda (R$)' ||
                    campo.tipo === 'Percentual' ? (
                    <div className="auth-password-control">
                      <input
                        id={idCampo}
                        type="number"
                        step={numeroStep}
                        min={campo.minimo}
                        max={campo.maximo}
                        {...comum}
                        placeholder={
                          campo.placeholder ??
                          (campo.tipo === 'Moeda (R$)' ? '0,00' : campo.tipo === 'Percentual' ? '0' : undefined)
                        }
                        onChange={(event) => atualizar(event.target.value)}
                      />
                      {campo.unidade && <span className="label">{campo.unidade}</span>}
                    </div>
                  ) : (
                    <input
                      id={idCampo}
                      {...comum}
                      type={
                        campo.tipo === 'Data'
                          ? 'date'
                          : campo.tipo === 'Hora'
                            ? 'time'
                            : campo.tipo === 'Data e hora'
                              ? 'datetime-local'
                              : campo.tipo === 'E-mail'
                                ? 'email'
                                : campo.tipo === 'Telefone'
                                  ? 'tel'
                                  : 'text'
                      }
                      inputMode={
                        campo.tipo === 'CPF/CNPJ' || campo.tipo === 'Telefone'
                          ? 'numeric'
                          : undefined
                      }
                      minLength={campo.minCaracteres}
                      maxLength={campo.maxCaracteres}
                      onChange={(event) => atualizar(event.target.value)}
                    />
                  )}
                  {campo.dica && <p className="new-visit-field-hint">{campo.dica}</p>}
                </div>
              )
            })}

            <div className="new-visit-field new-visit-field-wide">
              <label htmlFor="observacoes" className="label">
                {t('visitaObservacoes')}
              </label>
              <textarea
                id="observacoes"
                value={observacoes}
                onChange={(event) => setRascunho((atual) => ({ ...atual, observacoes: event.target.value }))}
                maxLength={2000}
                rows={4}
                className="textarea"
              />
              <p className="new-visit-field-hint">
                {observacoes.length}/2000 {t('visitaCaracteres')}
              </p>
            </div>
          </div>

          <div className="new-visit-divider" />

          <section className="new-visit-evidence" aria-labelledby="new-visit-photos-title">
            <div className="new-visit-section-heading">
              <div>
                <p className="new-visit-section-kicker">02 / 03</p>
                <h2 id="new-visit-photos-title">{t('visitaFotos')}</h2>
              </div>
              <span>{fotos.length} {t('visitaFotos')}</span>
            </div>
            <div className="new-visit-upload">
              <span className="new-visit-upload-icon" aria-hidden="true">
                <Icon name="upload" size={18} />
              </span>
              <div className="new-visit-upload-copy">
                <strong>{t('visitaFotos')}</strong>
                <p>{t('visitaFotosDica')}</p>
              </div>
              <label htmlFor="fotos" className="btn btn-soft new-visit-upload-button">
                {t('visitaSelecionarFotos')}
              </label>
              <input
                id="fotos"
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                onChange={aoSelecionarFotos}
                className="new-visit-file-input"
              />
            </div>
            {fotos.length > 0 && (
              <ul className="new-visit-photo-list" aria-label={t('visitaFotos')}>
                {fotos.map((foto, indice) => (
                  <li key={`${foto.nome}-${indice}`} className="new-visit-photo-item">
                    <span className="new-visit-photo-mark" aria-hidden="true">
                      <Icon name="image" size={18} />
                    </span>
                    <span className="new-visit-photo-name">{foto.nome}</span>
                    <small>{(foto.blob.size / 1024).toFixed(0)} KB</small>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="new-visit-divider" />

          <section className="new-visit-signature" aria-labelledby="new-visit-signature-title">
            <div className="new-visit-section-heading">
              <div>
                <p className="new-visit-section-kicker">03 / 03</p>
                <h2 id="new-visit-signature-title">{t('visitaAssinatura')}</h2>
              </div>
              <span>{t('visitaAssinaturaDica')}</span>
            </div>
            <div className="new-visit-signature-canvas">
              <AssinaturaCanvas
                key={assinaturaChave}
                onAssinatura={(blob) => setRascunho((atual) => ({ ...atual, assinatura: blob }))}
              />
            </div>
          </section>

          {erro && (
            <p role="alert" className="new-visit-alert is-error">
              {erro}
            </p>
          )}
          {mensagem && (
            <p role="status" className="new-visit-alert is-success">
              {mensagem}
            </p>
          )}

          <div className="new-visit-form-footer">
            <p>
              {!empresaId
                ? t('visitaAguarde')
                : cotaEsgotada
                  ? t('visitaPlanoLimiteAtingido', { limite: limiteLaudosDia ?? 0 })
                  : t('visitaSalvar')}
            </p>
            <button
              type="submit"
              className="btn btn-primary new-visit-save-button"
              disabled={!empresaId || cotaEsgotada}
            >
              {t('visitaSalvar')}
              <Icon name="arrow-right" size={16} />
            </button>
          </div>
        </form>

        <aside className="new-visit-context">
          <section className="new-visit-context-card">
            <div className="new-visit-context-heading">
              <div>
                <h2>{t('autoSync')}</h2>
                <p>{t('visitaPendentes', { n: pendentes })}</p>
              </div>
              <span className="new-visit-context-icon" aria-hidden="true">
                <Icon name="refresh-cw" size={18} />
              </span>
            </div>

            <div className="new-visit-queue-row">
              <span>{t('visitaFilaPendentes')}</span>
              <strong>{new Intl.NumberFormat().format(pendentes)}</strong>
            </div>
            <div className="new-visit-queue-row">
              <span>{t('visitaFilaEntregues')}</span>
              <strong>{new Intl.NumberFormat().format(entregas.length)}</strong>
            </div>

            <button
              type="button"
              onClick={() => void sincronizar()}
              disabled={!empresaId}
              className="btn btn-soft new-visit-sync-button"
            >
              {t('visitaSincronizar')}
            </button>

            {resultado && (
              <p className="new-visit-sync-result" role="status">
                {t('visitaUltimoEnvio', {
                  enviadas: resultado.enviadas,
                  falhas: resultado.falhas,
                  tamanho: resultado.errosTamanho,
                })}
              </p>
            )}
          </section>

          <section className="new-visit-context-card">
            <div className="new-visit-context-heading">
              <div>
                <p className="new-visit-section-kicker">{t('visitaTitulo')}</p>
                <h2>{t('visitaPreviewTitulo')}</h2>
              </div>
              <span className="new-visit-preview-status">{t('visitaPreviewRascunho')}</span>
            </div>
            <div className="new-visit-preview">
              <span>{t('visitaCliente')}</span>
              <strong>{cliente.trim() || '—'}</strong>
              <span>{t('visitaTipo')}</span>
              <strong>{tipo.trim() || modeloSelecionado?.nome || '-'}</strong>
              {camposModelo
                .filter((campo) => campo.tipo !== 'secao' && campo.tipo !== 'Anexo' && campo.tipo !== 'Assinatura')
                .map((campo) => (
                  <div key={campo.id} style={{ display: 'contents' }}>
                    <span>{campo.rotulo}</span>
                    <strong>{valoresCampos[String(campo.id)]?.trim() || '-'}</strong>
                  </div>
                ))}
              <span>{t('visitaObservacoes')}</span>
              <p>{observacoes.trim() || '—'}</p>
            </div>
            <p className="new-visit-preview-footnote">{t('visitaPreviewDica')}</p>
          </section>

          <section className="new-visit-offline-tip">
            <span aria-hidden="true">
              <Icon name="check-circle" size={18} />
            </span>
            <div>
              <strong>{t('visitaOfflineTitulo')}</strong>
              <p>{t('visitaOfflineDescricao')}</p>
            </div>
          </section>

          {empresaId && entregas.length > 0 && (
            <section className="new-visit-context-card">
              <div className="new-visit-context-heading">
                <div>
                  <h2>{t('visitaLinks')}</h2>
                  <p>{entregas.length} {t('visitaLinks')}</p>
                </div>
              </div>
              <ul className="new-visit-deliveries">
                {entregas.map((entrega) => (
                  <li key={entrega.clientId}>
                    <a href={`/o/${entrega.token}`} className="new-visit-delivery-link">
                      <span className="new-visit-delivery-mark"><Icon name="external-link" size={13} /></span>
                      <span>{`/o/${entrega.token}`}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void copiarLink(entrega)}
                      className="new-visit-copy-button"
                      aria-label={t('visitaCopiar')}
                    >
                      {t('visitaCopiar')}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </main>
  )
}

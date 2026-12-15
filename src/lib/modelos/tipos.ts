export const TIPOS_CAMPO_MODELO = [
  'Texto curto',
  'Texto longo',
  'Número',
  'Moeda (R$)',
  'Percentual',
  'Escala 0-10',
  'Data',
  'Hora',
  'Data e hora',
  'Seleção',
  'Múltipla escolha',
  'Sim / não',
  'CPF/CNPJ',
  'E-mail',
  'Telefone',
  'Coordenadas',
  'Anexo',
  'Assinatura',
  'secao',
] as const

export type TipoCampoModelo = (typeof TIPOS_CAMPO_MODELO)[number]

export const TIPOS_COM_OPCOES: readonly TipoCampoModelo[] = ['Seleção', 'Múltipla escolha']

export const TIPOS_NUMERICOS: readonly TipoCampoModelo[] = [
  'Número',
  'Moeda (R$)',
  'Percentual',
  'Escala 0-10',
]

export const TIPOS_TEXTO_LONGO: readonly TipoCampoModelo[] = ['Texto longo']

export type LarguraCampo = 'meia' | 'inteira'

export type CampoModelo = {
  id: number
  rotulo: string
  tipo: TipoCampoModelo
  obrigatorio?: boolean
  opcoes?: string[]
  dica?: string
  placeholder?: string
  valorPadrao?: string
  largura?: LarguraCampo
  minimo?: number
  maximo?: number
  unidade?: string
  minCaracteres?: number
  maxCaracteres?: number
}

export type ModeloPronto = {
  id: string
  nome: string
  categoria: string
  descricao: string
  campos: CampoModelo[]
}

export type ModeloSalvo = {
  id: string
  nome: string
  descricao?: string | null
  categoria?: string | null
  campos: unknown
  tokenCompartilhamento?: string | null
  criadoEm?: string | null
  atualizadoEm?: string | null
}

/** Valor de um campo do modelo congelado no laudo (snapshot). */
export type CampoExtraLaudo = {
  id: number
  rotulo: string
  tipo: TipoCampoModelo
  valor: string | number | boolean | null
}

export type DadosLaudo = {
  cliente: string
  tipo: string
  observacoes: string
  /** Campos/seções do modelo preenchidos no momento do registro. */
  camposExtras?: CampoExtraLaudo[]
}

function textoCurto(valor: unknown, max: number, padrao = ''): string {
  if (typeof valor !== 'string') return padrao
  const limpo = valor.trim()
  return limpo ? limpo.slice(0, max) : padrao
}

function textoOpcional(valor: unknown, max: number): string | undefined {
  if (typeof valor !== 'string') return undefined
  const limpo = valor.trim()
  return limpo ? limpo.slice(0, max) : undefined
}

function numeroOpcional(valor: unknown): number | undefined {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor
  if (typeof valor === 'string' && valor.trim()) {
    const numero = Number(valor.trim().replace(',', '.'))
    if (Number.isFinite(numero)) return numero
  }
  return undefined
}

function inteiroOpcional(valor: unknown, minimo: number, maximo: number): number | undefined {
  const numero = numeroOpcional(valor)
  if (numero === undefined) return undefined
  const inteiro = Math.floor(numero)
  if (inteiro < minimo || inteiro > maximo) return undefined
  return inteiro
}

export function tipoComOpcoes(tipo: TipoCampoModelo): boolean {
  return TIPOS_COM_OPCOES.includes(tipo)
}

export function tipoNumerico(tipo: TipoCampoModelo): boolean {
  return TIPOS_NUMERICOS.includes(tipo)
}

/**
 * Sanitiza os campos de um modelo antes de gravar. Nunca aceita HTML/objetos
 * arbitrários no JSON: mantém apenas propriedades conhecidas do contrato.
 */
export function normalizarCamposModelo(entrada: unknown): CampoModelo[] {
  if (!Array.isArray(entrada)) return []
  const saida: CampoModelo[] = []
  for (let indice = 0; indice < entrada.length && saida.length < 80; indice++) {
    const bruto = entrada[indice]
    if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) continue
    const registro = bruto as Record<string, unknown>
    const idBruto = registro.id
    const id =
      typeof idBruto === 'number' && Number.isFinite(idBruto) && idBruto > 0
        ? Math.floor(idBruto)
        : indice + 1
    const rotulo = textoCurto(
      registro.rotulo ?? registro.label,
      160,
      indice === 0 ? 'Campo' : `Campo ${indice + 1}`,
    )
    const tipoBruto = typeof registro.tipo === 'string' ? registro.tipo.trim() : ''
    const tipo = (TIPOS_CAMPO_MODELO as readonly string[]).includes(tipoBruto)
      ? (tipoBruto as TipoCampoModelo)
      : 'Texto curto'
    const obrigatorio = tipo === 'secao' ? false : registro.obrigatorio === true
    const campo: CampoModelo = { id, rotulo, tipo, obrigatorio }

    if (tipoComOpcoes(tipo)) {
      const opcoesBrutas = Array.isArray(registro.opcoes)
        ? registro.opcoes
        : typeof registro.opcoes === 'string'
          ? registro.opcoes.split(/[,\n;]/)
          : []
      const opcoes = opcoesBrutas
        .map((opcao) => textoCurto(opcao, 120))
        .filter(Boolean)
        .slice(0, 40)
      campo.opcoes = opcoes.length > 0 ? opcoes : ['Opção 1', 'Opção 2']
    }

    if (tipo !== 'secao') {
      const dica = textoOpcional(registro.dica, 300)
      if (dica) campo.dica = dica
      const placeholder = textoOpcional(registro.placeholder, 120)
      if (placeholder) campo.placeholder = placeholder
      const valorPadrao = textoOpcional(registro.valorPadrao, 500)
      if (valorPadrao) campo.valorPadrao = valorPadrao
      const largura = registro.largura
      if (largura === 'meia' || largura === 'inteira') campo.largura = largura

      if (tipoNumerico(tipo)) {
        const minimo = numeroOpcional(registro.minimo)
        const maximo = numeroOpcional(registro.maximo)
        if (minimo !== undefined) campo.minimo = minimo
        if (maximo !== undefined) campo.maximo = maximo
        const unidade = textoOpcional(registro.unidade, 20)
        if (unidade) campo.unidade = unidade
      }

      if (tipo === 'Texto curto' || tipo === 'Texto longo') {
        const minCaracteres = inteiroOpcional(registro.minCaracteres, 0, 5000)
        const maxCaracteres = inteiroOpcional(registro.maxCaracteres, 1, 5000)
        if (minCaracteres !== undefined) campo.minCaracteres = minCaracteres
        if (maxCaracteres !== undefined) campo.maxCaracteres = maxCaracteres
      }
    }

    saida.push(campo)
  }
  return saida
}

/** Normaliza um valor preenchido para o snapshot do laudo. */
export function normalizarValorExtra(valor: unknown): string | number | boolean | null {
  if (valor === null || valor === undefined) return null
  if (typeof valor === 'boolean') return valor
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null
  if (typeof valor === 'string') return valor.slice(0, 5000)
  return null
}

export function montarCamposExtras(
  campos: CampoModelo[],
  valores: Record<string, unknown>,
): CampoExtraLaudo[] {
  const extras: CampoExtraLaudo[] = []
  for (const campo of campos) {
    if (campo.tipo === 'secao') {
      extras.push({ id: campo.id, rotulo: campo.rotulo, tipo: 'secao', valor: null })
      continue
    }
    const bruto = valores[String(campo.id)] ?? campo.valorPadrao
    const valor = normalizarValorExtra(bruto)
    // Campos vazios e não obrigatórios ficam de fora do snapshot para enxugar o PDF.
    if ((valor === null || valor === '') && !campo.obrigatorio) continue
    extras.push({
      id: campo.id,
      rotulo: campo.rotulo,
      tipo: campo.tipo,
      valor: valor === null || valor === '' ? '—' : valor,
    })
  }
  return extras
}

export function ehCampoExtraLaudo(valor: unknown): valor is CampoExtraLaudo {
  if (!valor || typeof valor !== 'object') return false
  const campo = valor as Partial<CampoExtraLaudo>
  return (
    typeof campo.id === 'number' &&
    typeof campo.rotulo === 'string' &&
    typeof campo.tipo === 'string'
  )
}

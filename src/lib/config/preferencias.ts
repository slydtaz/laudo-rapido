/** Chave versionada: mudanças de formato podem migrar sem ler lixo antigo. */
export const CHAVE_PREFERENCIAS = 'laudo-rapido:preferencias:v1'

export const TEMAS = ['claro', 'escuro', 'sistema'] as const
export type Tema = (typeof TEMAS)[number]

/** Paleta de cor independente do modo claro/escuro. */
export const PALETAS = ['ametista', 'oceano', 'floresta', 'ambar', 'grafite', 'rubi', 'rose', 'oliva'] as const
export type Paleta = (typeof PALETAS)[number]

export const IDIOMAS = [
  { codigo: 'ptBR', tag: 'pt-BR', nome: 'Português (Brasil)' },
  { codigo: 'en', tag: 'en', nome: 'English' },
  { codigo: 'es', tag: 'es', nome: 'Español' },
  { codigo: 'fr', tag: 'fr', nome: 'Français' },
  { codigo: 'de', tag: 'de', nome: 'Deutsch' },
] as const
export type Idioma = (typeof IDIOMAS)[number]['codigo']

export const MOVIMENTOS = ['completo', 'reduzido'] as const
export type Movimento = (typeof MOVIMENTOS)[number]

export const TAMANHOS_TEXTO = ['normal', 'grande', 'extra'] as const
export type TamanhoTexto = (typeof TAMANHOS_TEXTO)[number]

export const DENSIDADES = ['confortavel', 'compacta'] as const
export type Densidade = (typeof DENSIDADES)[number]

export const GRADIENTES = ['normal', 'intenso', 'suave', 'parado'] as const
export type Gradiente = (typeof GRADIENTES)[number]

export type Preferencias = {
  tema: Tema
  paleta: Paleta
  idioma: Idioma
  movimento: Movimento
  autoSync: boolean
  tamanhoTexto: TamanhoTexto
  densidade: Densidade
  gradiente: Gradiente
}

export const PREFERENCIAS_PADRAO: Preferencias = {
  tema: 'sistema',
  paleta: 'ametista',
  idioma: 'ptBR',
  movimento: 'completo',
  autoSync: true,
  tamanhoTexto: 'normal',
  densidade: 'confortavel',
  gradiente: 'normal',
}

const CODIGOS_IDIOMA = IDIOMAS.map((idioma) => idioma.codigo) as Idioma[]

function umDe<T extends string>(
  valor: unknown,
  opcoes: readonly T[],
  padrao: T,
): T {
  return typeof valor === 'string' && (opcoes as readonly string[]).includes(valor)
    ? (valor as T)
    : padrao
}

/** Nunca lança: localStorage pode estar cheio, bloqueado ou corrompido. */
export function lerPreferencias(): Preferencias {
  const padrao = { ...PREFERENCIAS_PADRAO }
  if (typeof window === 'undefined') return padrao

  // Sem escolha explícita, herda o reduced motion do sistema.
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    padrao.movimento = 'reduzido'
  }

  try {
    const bruto = window.localStorage.getItem(CHAVE_PREFERENCIAS)
    if (!bruto) return padrao

    const dados: unknown = JSON.parse(bruto)
    if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) return padrao

    const objeto = dados as Record<string, unknown>
    return {
      tema: umDe(objeto.tema, TEMAS, padrao.tema),
      paleta: umDe(objeto.paleta, PALETAS, padrao.paleta),
      idioma: umDe(objeto.idioma, CODIGOS_IDIOMA, padrao.idioma),
      movimento: umDe(objeto.movimento, MOVIMENTOS, padrao.movimento),
      autoSync: typeof objeto.autoSync === 'boolean' ? objeto.autoSync : padrao.autoSync,
      tamanhoTexto: umDe(objeto.tamanhoTexto, TAMANHOS_TEXTO, padrao.tamanhoTexto),
      densidade: umDe(objeto.densidade, DENSIDADES, padrao.densidade),
      gradiente: umDe(objeto.gradiente, GRADIENTES, padrao.gradiente),
    }
  } catch {
    return padrao
  }
}

export function salvarPreferencias(preferencias: Preferencias): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(preferencias))
  } catch {
    // Armazenamento indisponível: as preferências valem só nesta sessão.
  }
}

export function tagDoIdioma(idioma: Idioma): string {
  return IDIOMAS.find((item) => item.codigo === idioma)?.tag ?? 'pt-BR'
}

/** Espelha as preferências nos atributos que os tokens CSS consomem. */
export function aplicarPreferencias(
  preferencias: Preferencias,
  prefereEscuro = false,
): void {
  if (typeof document === 'undefined') return
  const raiz = document.documentElement
  raiz.dataset.theme = resolverTema(preferencias.tema, prefereEscuro)
  raiz.dataset.paleta = preferencias.paleta
  raiz.dataset.motion = preferencias.movimento
  raiz.dataset.texto = preferencias.tamanhoTexto
  raiz.dataset.density = preferencias.densidade
  raiz.dataset.gradient = preferencias.gradiente
  raiz.lang = tagDoIdioma(preferencias.idioma)

  // A barra do navegador/PWA também acompanha a paleta ativa.
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    const cor = getComputedStyle(raiz).getPropertyValue('--brand-deep').trim()
    if (cor) meta.setAttribute('content', cor)
  }
}

/** Resolve "sistema" para um tema concreto usando a preferência do SO. */
export function resolverTema(
  tema: Tema,
  prefereEscuro = false,
): 'claro' | 'escuro' {
  if (tema === 'sistema') return prefereEscuro ? 'escuro' : 'claro'
  return tema
}

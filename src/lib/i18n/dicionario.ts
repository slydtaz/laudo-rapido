import type { Idioma } from '@/lib/config/preferencias'

import { de } from './textos/de'
import { en } from './textos/en'
import { es } from './textos/es'
import { fr } from './textos/fr'
import { ptBR, type ChaveTexto, type DicionarioTextos } from './textos/ptbr'

export { ptBR }
export type { ChaveTexto, DicionarioTextos }

export const IDIOMAS_TEXTOS: Record<Idioma, DicionarioTextos> = {
  ptBR,
  en,
  es,
  fr,
  de,
}

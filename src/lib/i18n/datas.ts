import { tagDoIdioma, type Idioma } from '@/lib/config/preferencias'

/**
 * Formata data e hora no idioma escolhido na interface.
 *
 * `toLocaleDateString()` sem argumento usa o locale do sistema operacional, que
 * não acompanha a preferência do app: um usuário com o app em inglês e o
 * sistema em português via a data em português. Aqui a tag vem sempre de
 * `tagDoIdioma`, a mesma fonte usada em `document.documentElement.lang`.
 */
export function formatarData(
  valor: string | Date,
  idioma: Idioma,
  opcoes: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  return new Intl.DateTimeFormat(tagDoIdioma(idioma), opcoes).format(new Date(valor))
}

/** Hora curta no idioma da interface. */
export function formatarHora(valor: string | Date, idioma: Idioma): string {
  return new Intl.DateTimeFormat(tagDoIdioma(idioma), { timeStyle: 'short' }).format(
    new Date(valor),
  )
}

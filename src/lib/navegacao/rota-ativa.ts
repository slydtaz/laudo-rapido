/**
 * Returns the single navigation href that best matches the current pathname.
 * Exact/child matches are allowed only on segment boundaries; the longest
 * matching href wins so a child route always takes precedence over its parent.
 */
function normalizarPath(path: string): string {
  const semQuery = path.split(/[?#]/, 1)[0] || '/'
  const comBarraInicial = semQuery.startsWith('/') ? semQuery : `/${semQuery}`
  return comBarraInicial.length > 1 ? comBarraInicial.replace(/\/+$/, '') : '/'
}

export function rotaMaisEspecifica(pathname: string, hrefs: string[]): string | null {
  const atual = normalizarPath(pathname)

  const correspondentes = hrefs
    .map(normalizarPath)
    .filter((href) => atual === href || (href !== '/' && atual.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)

  return correspondentes[0] ?? null
}

'use client'

const CLASSES_ISCA =
  'ad-banner adsbox ad-placement pub_300x250 pub_300x250m text-ad textAd sponsored-ad'

/**
 * Um bloqueador cosmético esconde a isca (display/visibility/opacity ou
 * tamanho zero). A checagem é pura para poder ser testada sem rede.
 */
export function baitFoiBloqueado(elemento: HTMLElement | null): boolean {
  if (!elemento) return true
  if (elemento.offsetHeight === 0 || elemento.offsetWidth === 0) return true

  const estilo = window.getComputedStyle(elemento)
  return (
    estilo.display === 'none' ||
    estilo.visibility === 'hidden' ||
    estilo.opacity === '0'
  )
}

/**
 * Detecta bloqueador cosmético sem depender de rede de anúncios. O elemento
 * fica fora da tela, não recebe foco e é removido logo após a checagem.
 */
export async function detectarAdblock(espera = 180): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) {
    return false
  }

  const isca = document.createElement('div')
  isca.className = CLASSES_ISCA
  isca.id = 'ad-banner-test'
  isca.setAttribute('aria-hidden', 'true')
  isca.style.cssText =
    'position:fixed;left:-10000px;top:0;width:300px;height:250px;pointer-events:none;'

  document.body.appendChild(isca)
  await new Promise((resolver) => window.setTimeout(resolver, espera))
  const bloqueado = baitFoiBloqueado(isca)
  isca.remove()

  return bloqueado
}

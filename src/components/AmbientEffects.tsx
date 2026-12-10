'use client'

import { useEffect } from 'react'

type AmbientBlob = {
  seed: number
  colorA: [number, number, number]
  colorB: [number, number, number]
  size: number
  speedX: number
  speedY: number
  colorSpeed: number
  phase: number
}

function smoothNoise(seed: number, position: number): number {
  const left = Math.floor(position)
  const fraction = position - left
  const eased = fraction * fraction * (3 - 2 * fraction)
  const hash = (value: number) => {
    const raw = Math.sin((value + seed) * 127.1) * 43758.5453123
    return raw - Math.floor(raw)
  }
  return hash(left) * (1 - eased) + hash(left + 1) * eased
}

function misturar(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): string {
  const canal = (indice: 0 | 1 | 2) => Math.round(a[indice] + (b[indice] - a[indice]) * t)
  return `${canal(0)}, ${canal(1)}, ${canal(2)}`
}

/** Cores do fundo procedural por paleta; acompanham data-paleta. */
const PALETAS_AMBIENTE: Record<string, Array<[number, number, number]>> = {
  ametista: [
    [124, 58, 237],
    [109, 40, 217],
    [139, 92, 246],
    [167, 139, 250],
    [76, 29, 149],
    [91, 33, 182],
  ],
  oceano: [
    [14, 116, 144],
    [8, 145, 178],
    [6, 182, 212],
    [103, 232, 249],
    [3, 105, 161],
    [21, 94, 117],
  ],
  floresta: [
    [21, 128, 61],
    [22, 163, 74],
    [34, 197, 94],
    [134, 239, 172],
    [4, 120, 87],
    [20, 83, 45],
  ],
  ambar: [
    [180, 83, 9],
    [217, 119, 6],
    [245, 158, 11],
    [252, 211, 77],
    [154, 52, 18],
    [120, 53, 15],
  ],
  grafite: [
    [71, 85, 105],
    [100, 116, 139],
    [148, 163, 184],
    [203, 213, 225],
    [30, 41, 59],
    [51, 65, 85],
  ],
}

export default function AmbientEffects() {
  useEffect(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.global-mesh')
    const context = canvas?.getContext('2d', { alpha: true })
    if (!canvas || !context) return

    const palette =
      PALETAS_AMBIENTE[document.documentElement.dataset.paleta ?? 'ametista'] ??
      PALETAS_AMBIENTE.ametista
    const blobs: AmbientBlob[] = palette.map((color, index) => ({
      seed: Math.random() * 1000 + index * 91,
      colorA: color,
      colorB: palette[(index + 1 + Math.floor(Math.random() * 3)) % palette.length],
      size: 0.36 + Math.random() * 0.24,
      speedX: 0.14 + Math.random() * 0.08,
      speedY: 0.12 + Math.random() * 0.07,
      colorSpeed: 0.035 + Math.random() * 0.035,
      phase: Math.random() * 100,
    }))

    let width = 0
    let height = 0
    let frame = 0
    let lastFrame = 0
    let running = false
    let reduced = false
    const frameInterval = 1000 / 40

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      const pixelRatio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.15 : 1.4)
      canvas.width = Math.max(1, Math.round(width * pixelRatio))
      canvas.height = Math.max(1, Math.round(height * pixelRatio))
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      if (reduced) draw(performance.now())
    }

    const draw = (now: number) => {
      if (!width || !height) return
      const seconds = now / 1000
      context.clearRect(0, 0, width, height)

      blobs.forEach((blob, index) => {
        const drift = seconds * blob.speedX + blob.phase
        const x = width * (0.08 + smoothNoise(blob.seed, drift) * 0.84)
        const y = height * (0.06 + smoothNoise(blob.seed + 37, seconds * blob.speedY + blob.phase * 0.73) * 0.88)
        const radius = Math.max(width, height) * blob.size * (0.78 + smoothNoise(blob.seed + 83, seconds * 0.024 + blob.phase) * 0.48)
        const cor = misturar(
          blob.colorA,
          blob.colorB,
          smoothNoise(blob.seed + 211, seconds * blob.colorSpeed + blob.phase * 0.41),
        )
        const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
        const centerAlpha = index === 2 ? 0.3 : 0.26
        gradient.addColorStop(0, `rgba(${cor}, ${centerAlpha})`)
        gradient.addColorStop(0.42, `rgba(${cor}, 0.14)`)
        gradient.addColorStop(1, `rgba(${cor}, 0)`)
        context.fillStyle = gradient
        context.fillRect(0, 0, width, height)
      })
    }

    const tick = (now: number) => {
      if (!running) return
      if (now - lastFrame >= frameInterval) {
        draw(now)
        lastFrame = now
      }
      frame = window.requestAnimationFrame(tick)
    }

    const stop = () => {
      running = false
      window.cancelAnimationFrame(frame)
    }
    const start = () => {
      if (running || document.hidden || reduced) return
      running = true
      frame = window.requestAnimationFrame(tick)
    }
    const syncMotion = () => {
      // A preferência do site é a fonte de verdade; o Windows não deve
      // congelar o gradiente quando o usuário escolheu movimento completo.
      reduced = document.documentElement.dataset.motion === 'reduzido'
      if (reduced) {
        stop()
        draw(performance.now())
      } else {
        start()
      }
    }
    const syncPalette = () => {
      const nome = document.documentElement.dataset.paleta ?? 'ametista'
      const proxima = PALETAS_AMBIENTE[nome] ?? PALETAS_AMBIENTE.ametista
      blobs.forEach((blob, index) => {
        blob.colorA = proxima[index % proxima.length]
        blob.colorB = proxima[(index + 1 + Math.floor(Math.random() * 3)) % proxima.length]
      })
      if (reduced) draw(performance.now())
    }
    const visibility = () => document.hidden ? stop() : start()

    const motionObserver = new MutationObserver(syncMotion)
    motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
    const paletteObserver = new MutationObserver(syncPalette)
    paletteObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-paleta'] })
    window.addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', visibility)
    resize()
    syncMotion()
    syncPalette()

    // Revela os blocos em sequência ao entrarem na área visível, sem reservar
    // espaço, alterar alturas ou esconder conteúdo antes da hidratação.
    const revealed = new WeakSet<Element>()
    let observer: IntersectionObserver | null = null
    const scan = () => {
      if (!observer || reduced) return
      const selector = [
        'main > *',
        '.product-list > *',
        '.product-stats > *',
        '.product-reader-content > *',
        '.account-flow-inventory > div',
        '.account-flow-checklist > div',
        '.product-security-row',
        '.account-flow-device',
      ].join(',')
      const grouped = new Map<Element, number>()
      document.querySelectorAll(selector).forEach((element) => {
        if (revealed.has(element) || element.classList.contains('lr-reveal')) return
        if (!(element instanceof HTMLElement)) return
        const parent = element.parentElement
        const index = parent ? grouped.get(parent) ?? 0 : 0
        if (parent) grouped.set(parent, index + 1)
        element.style.setProperty('--lr-reveal-delay', `${Math.min(index, 5) * 58}ms`)
        element.classList.add('lr-reveal')
        revealed.add(element)
        observer?.observe(element)
      })
    }

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.setAttribute('data-revealed', 'true')
          observer?.unobserve(entry.target)
        })
      }, { threshold: 0.06, rootMargin: '0px 0px -7% 0px' })
    }

    const contentObserver = new MutationObserver(() => {
      if (observer) scan()
      else {
        document.querySelectorAll('main > *, .product-list > *, .product-stats > *').forEach((element) => {
          element.setAttribute('data-revealed', 'true')
        })
      }
    })
    contentObserver.observe(document.body, { childList: true, subtree: true })
    scan()
    if (!observer) {
      document.querySelectorAll('main > *, .product-list > *, .product-stats > *').forEach((element) => {
        element.setAttribute('data-revealed', 'true')
      })
    }

    return () => {
      stop()
      motionObserver.disconnect()
      paletteObserver.disconnect()
      contentObserver.disconnect()
      observer?.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])

  return <canvas className="global-mesh" aria-hidden="true" />
}

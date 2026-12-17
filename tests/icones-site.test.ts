import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

describe('ícones e logo para busca do Google', () => {
  it('publica favicon.ico, PNGs em múltiplos de 48px e apple-touch-icon', () => {
    const pub = path.join(process.cwd(), 'public')
    let total = 0
    for (const arquivo of [
      'favicon.ico',
      'favicon-48x48.png',
      'favicon-96x96.png',
      'apple-touch-icon.png',
      'icon-192.png',
      'icon-512.png',
    ]) {
      expect(existsSync(path.join(pub, arquivo)), arquivo).toBe(true)
      const bytes = readFileSync(path.join(pub, arquivo)).length
      expect(bytes, arquivo).toBeGreaterThan(100)
      total += bytes
    }
    // Ícones otimizados: antes somavam ~780 KB; o limite evita regressão de peso.
    expect(total).toBeLessThan(200_000)
  })

  it('declara os ícones no layout e o logo no JSON-LD da homepage', () => {
    const layout = readFileSync(path.join(process.cwd(), 'src/app/layout.tsx'), 'utf8')
    expect(layout).toContain("'/favicon.ico'")
    expect(layout).toContain("'/favicon-48x48.png'")
    expect(layout).toContain("'/favicon-96x96.png'")
    expect(layout).toContain("'/apple-touch-icon.png'")

    const home = readFileSync(
      path.join(process.cwd(), 'src/app/(publico)/apresentacao/page.tsx'),
      'utf8',
    )
    expect(home).toContain('logo: {')
    expect(home).toContain("'@type': 'ImageObject'")
    expect(home).toContain('url: `${BASE}/icon-512.png`')
    expect(home).toContain('width: 512')
    expect(home).toContain('height: 512')
  })
})

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import sharp from 'sharp'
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

  it('publica imagem de compartilhamento 1200x630 leve e a declara na home com cache', async () => {
    const arquivo = path.join(process.cwd(), 'public', 'og-image.png')
    expect(existsSync(arquivo)).toBe(true)
    const bytes = readFileSync(arquivo).length
    expect(bytes).toBeGreaterThan(20_000)
    expect(bytes).toBeLessThan(150_000)
    const meta = await sharp(arquivo).metadata()
    expect(meta.width).toBe(1200)
    expect(meta.height).toBe(630)

    const home = readFileSync(
      path.join(process.cwd(), 'src/app/(publico)/apresentacao/page.tsx'),
      'utf8',
    )
    expect(home).toContain("'/og-image.png'")
    expect(home).toContain("card: 'summary_large_image'")
    expect(home).toContain('width: 1200')
    expect(home).toContain('height: 630')
    // Alt acompanha a promessa do H1 (paridade mínima de copy).
    expect(home.lastIndexOf('mesmo sem internet')).toBeGreaterThan(-1)

    const config = readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8')
    expect(config).toContain("'/og-image.png'")
  })
})

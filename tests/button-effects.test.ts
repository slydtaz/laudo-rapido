import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8')

describe('estilo dos botões alinhado ao Doop', () => {
  it('não aplica o anel metálico giratório globalmente', () => {
    expect(layout).not.toContain('button-effects.css')
    expect(css).not.toContain('--lr-btn-glow-angle')
    expect(css).toContain('@keyframes lr-edge-orbit')
    expect(css).toContain('at 50% 0%')
    expect(css).toContain('at 100% 50%')
    expect(css).toContain('at 50% 100%')
    expect(css).toContain('at 0% 50%')
    expect(css).toContain('.btn-primary::before')
    expect(css).toContain('inset: 1px')
    expect(css).toContain('background: radial-gradient(50% 50% at 50% 50%')
    expect(css).toContain('animation: lr-edge-orbit')
    expect((css.match(/\.btn-primary\s*\{/g) ?? []).length).toBe(1)
  })

  it('mantém movimento respeitando as preferências de acessibilidade', () => {
    expect(css).not.toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/)
    expect(css).toMatch(/\[data-motion=['"]reduzido['"]\]/)
    expect(css).toContain('--lr-edge-x')
  })
})

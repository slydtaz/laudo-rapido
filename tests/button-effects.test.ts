import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8')

describe('efeito de contorno dos botões', () => {
  it('não gira um gradiente circular no centro do botão', () => {
    expect(layout).not.toContain('button-effects.css')
    expect(css).toContain('@keyframes lr-border-trace')
    expect(css).toContain('offset-path: inset(1px round 999px)')
    expect(css).toContain('offset-anchor: 50% 50%')
    expect(css).toContain('offset-rotate: auto')
    expect(css).toContain('animation: lr-border-trace 3.6s linear infinite')
    expect(css).not.toContain('lr-edge-orbit')
    expect(css).not.toContain('mask-composite: exclude')
    expect(css).not.toContain('background: conic-gradient(')
  })

  it('mantém uma borda estável em navegadores sem motion-path', () => {
    expect(css).toContain('Fallback universal')
    expect(css).toContain('@supports (offset-path: inset(0 round 999px))')
    expect(css).toContain('.btn-primary::after')
    expect(css).toContain('content: none')
  })

  it('respeita o movimento reduzido definido no site', () => {
    expect(css).toContain("[data-motion='reduzido'] .btn-primary::after")
    expect(css).toContain('animation: none !important')
    expect(css).not.toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/)
  })
})

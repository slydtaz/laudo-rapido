import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8')
const effect = css.slice(css.lastIndexOf('@keyframes lr-border-trace'))

describe('efeito de contorno dos botões', () => {
  it('não gira um gradiente circular no centro do botão', () => {
    expect(layout).not.toContain('button-effects.css')
    expect(effect).toContain('@keyframes lr-border-trace')
    expect(effect).toContain('offset-path: inset(1px round 999px)')
    expect(effect).toContain('offset-anchor: 50% 50%')
    expect(effect).toContain('offset-rotate: auto')
    expect(effect).toContain('animation: lr-border-trace 3.6s linear infinite')
    expect(effect).not.toContain('lr-edge-orbit')
    expect(effect).not.toContain('mask-composite: exclude')
    expect(effect).not.toContain('background: conic-gradient(')
  })

  it('mantém uma borda estável em navegadores sem motion-path', () => {
    expect(effect).toContain('Fallback universal')
    expect(effect).toContain('@supports (offset-path: inset(0 round 999px))')
    expect(effect).toContain('.btn-primary::after')
    expect(effect).toContain('content: none')
  })

  it('respeita o movimento reduzido definido no site', () => {
    expect(effect).toContain("[data-motion='reduzido'] .btn-primary::after")
    expect(effect).toContain('animation: none !important')
    expect(css).not.toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/)
  })
})

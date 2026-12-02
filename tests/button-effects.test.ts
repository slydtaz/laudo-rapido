import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const caminho = resolve(process.cwd(), 'src/app/button-effects.css')
const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = existsSync(caminho) ? readFileSync(caminho, 'utf8') : ''

describe('efeito de borda dos botões', () => {
  it('usa um anel conic-gradient com ângulo animável', () => {
    expect(css).toMatch(/@property\s+--lr-btn-glow-angle/)
    expect(css).toMatch(/conic-gradient/)
    expect(css).toMatch(/@keyframes\s+lr-btn-glow-rotation/)
  })

  it('respeita movimento reduzido do sistema e a preferência interna', () => {
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/)
    expect(css).toMatch(/data-motion=['"]reduzido['"]\s+\.btn|\.btn\s*\{[^}]*animation:\s*none/s)
  })

  it('não anima botões desabilitados', () => {
    expect(css).toMatch(/\.btn:disabled/)
    expect(css).toMatch(/animation:\s*none/)
  })
})

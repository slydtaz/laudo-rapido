import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8')
const buttonStart = css.indexOf('  .btn-primary {')
const buttonEnd = css.indexOf('  /* Remove o risco vertical antigo', buttonStart)
const buttonStyles = css.slice(buttonStart, buttonEnd)

describe('acabamento visual global', () => {
  it('mantém o botão primário estável enquanto o efeito definitivo é escolhido', () => {
    expect(buttonStyles).toContain('background: linear-gradient(115deg, var(--brand), var(--brand-strong))')
    expect(buttonStyles).toContain('transform: translateY(-1px)')
    expect(buttonStyles).toContain('.btn-primary::after { content: none; display: none; }')
    expect(css).not.toContain('lr-border-trace')
    expect(css).not.toContain('lr-edge-orbit')
    expect(css).not.toContain('offset-path:')
  })

  it('monta quatro blobs do Aurora Mesh no layout raiz, atrás de todas as páginas', () => {
    expect(layout).toContain('<div className="global-mesh" aria-hidden="true">')
    expect((layout.match(/global-mesh__blob global-mesh__blob--/g) ?? []).length).toBe(4)
    expect(css).toContain('body > :not(.global-mesh)')
    expect(css).toContain('.global-mesh {')
    expect(css).toContain('position: fixed;')
    expect(css).toContain('@keyframes global-mesh-one')
    expect(css).toContain('@keyframes global-mesh-two')
    expect(css).toContain('@keyframes global-mesh-three')
    expect(css).toContain('@keyframes global-mesh-four')
  })

  it('adapta o blend ao tema e respeita a preferência de movimento reduzido', () => {
    expect(css).toContain(":root[data-theme='escuro'] .global-mesh")
    expect(css).toContain("mix-blend-mode: screen;")
    expect(css).toContain("[data-motion='reduzido'] .global-mesh__blob")
    expect(css).toContain('animation: none !important')
  })
})

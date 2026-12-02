import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8')
const meshStart = css.indexOf('.global-mesh {')
const meshEnd = css.indexOf('@layer components {\n  .btn-primary', meshStart)
const meshStyles = css.slice(meshStart, meshEnd)
const buttonStart = css.indexOf('.product-button-shine')
const buttonEnd = css.indexOf('/* Scroll reveal progressivo', buttonStart)
const buttonStyles = css.slice(buttonStart, buttonEnd)

describe('acabamento visual global', () => {
  it('mantém o botão primário estável enquanto os efeitos ficam restritos a ações escolhidas', () => {
    expect(css).not.toContain('lr-border-trace')
    expect(css).not.toContain('lr-edge-orbit')
    expect(css).not.toContain('offset-path:')
    expect(buttonStyles).toContain('.product-button-shine')
    expect(buttonStyles).toContain('.product-button-pushable')
    expect(buttonStyles).toContain('@keyframes product-button-shine')
  })

  it('usa o mesh MIT sem isolamento ou blend mode que esconda as cores', () => {
    expect(layout).toContain('<div className="global-mesh" aria-hidden="true" />')
    expect(meshStyles).toContain('position: fixed;')
    expect(meshStyles).toContain('inset: 0;')
    expect(meshStyles).toContain('z-index: 0;')
    expect(meshStyles).toContain('radial-gradient(ellipse 48rem 38rem')
    expect(meshStyles).toContain('animation: global-mesh-blob-one')
    expect(meshStyles).not.toContain('mix-blend-mode')
    expect(meshStyles).not.toContain('isolation: isolate')
  })

  it('tem movimento visível independente em desktop e mobile e respeita motion reduzido', () => {
    expect(meshStyles).toContain('@keyframes global-mesh-blob-one')
    expect(meshStyles).toContain('@keyframes global-mesh-blob-two')
    expect(meshStyles).toContain('@media (max-width: 760px)')
    expect(css).toContain("[data-motion='reduzido'] .global-mesh")
    expect(css).toContain('animation: none !important')
  })

  it('mantém a camada de fundo atrás de todos os elementos da aplicação', () => {
    expect(css).toContain('body > :not(.global-mesh)')
    expect(css).toContain('z-index: 1;')
  })
})

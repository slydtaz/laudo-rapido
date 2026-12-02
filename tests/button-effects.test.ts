import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8')
const meshStart = css.indexOf('.global-mesh {')
const meshEnd = css.indexOf('@keyframes global-mesh-blob-one', meshStart)
const meshStyles = css.slice(meshStart, meshEnd)
const buttonStart = css.indexOf('.product-button-primary:not(:disabled)')
const buttonEnd = css.indexOf('.product-stats', buttonStart)
const buttonStyles = css.slice(buttonStart, buttonEnd)

describe('acabamento visual global', () => {
  it('usa aro neon orbital e glow pulsante nas ações primárias sem mudar dimensões', () => {
    expect(buttonStyles).toContain('.product-button-primary:not(:disabled)::before')
    expect(buttonStyles).toContain('.btn-primary:not(:disabled)::before')
    expect(buttonStyles).toContain('conic-gradient(')
    expect(buttonStyles).toContain('mask-composite: exclude')
    expect(buttonStyles).toContain('@property --product-neon-angle')
    expect(buttonStyles).toContain('@keyframes product-neon-angle')
    expect(buttonStyles).toContain('to { --product-neon-angle: 360deg; }')
    expect(buttonStyles).not.toContain('transform: rotate(1turn)')
    expect(buttonStyles).toContain('@keyframes product-neon-pulse')
    expect(buttonStyles).toContain('animation: product-neon-angle 3.2s linear infinite')
    expect(buttonStyles).toContain('animation: product-neon-pulse 2.8s ease-in-out infinite')
    expect(buttonStyles).toContain('.product-button-shine::after { content: none; display: none; }')
    expect(buttonStyles).not.toContain('offset-path:')
    expect(buttonStyles).not.toContain('--push-depth')
  })

  it('mantém o mesh em movimento por transform e opacidade, sem depender de background-position', () => {
    expect(layout).toContain('<div className="global-mesh" aria-hidden="true" />')
    expect(meshStyles).toContain('position: fixed;')
    expect(meshStyles).toContain('inset: 0;')
    expect(meshStyles).toContain('will-change: transform, opacity;')
    expect(meshStyles).toContain('animation: global-mesh-drift 18s ease-in-out infinite alternate;')
    expect(meshStyles).toContain('background-size: 145% 145%, 155% 155%, 165% 165%;')
    expect(css).toContain('@keyframes global-mesh-drift')
    expect(css).toContain('background-position: 42% 36%, 58% 44%, 38% 55%')
    expect(meshStyles).toContain('animation: global-mesh-blob-one 10s')
    expect(meshStyles).toContain('animation: global-mesh-blob-two 13s')
    expect(css).toContain('@keyframes global-mesh-blob-one')
    expect(css).toContain('@keyframes global-mesh-blob-two')
    expect(css).toContain('translate3d(25vw, 19vh, 0)')
    expect(css).toContain('translate3d(-26vw, -21vh, 0)')
    expect(meshStyles).not.toContain('mix-blend-mode')
    expect(meshStyles).not.toContain('isolation: isolate')
  })

  it('mantém movimento visível em desktop e mobile e respeita a preferência interna de movimento reduzido', () => {
    expect(meshStyles).toContain('@media (max-width: 760px)')
    expect(css).toContain("[data-motion='reduzido'] .global-mesh::before")
    expect(css).toContain("[data-motion='reduzido'] .product-button-primary")
    expect(css).toContain('animation: none !important')
  })

  it('mantém a camada de fundo atrás de todos os elementos da aplicação', () => {
    expect(css).toContain('body > :not(.global-mesh)')
    expect(css).toContain('z-index: 1;')
  })
})

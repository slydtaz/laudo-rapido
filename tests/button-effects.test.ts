import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8')
const ambient = readFileSync(resolve(process.cwd(), 'src/components/AmbientEffects.tsx'), 'utf8')
const meshStart = css.indexOf('.global-mesh {')
const meshEnd = css.indexOf('@layer components {', meshStart)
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
    expect(css).toContain('@property --product-neon-angle')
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

  it('usa canvas procedural com ruído suave e trajetórias diferentes por sessão', () => {
    expect(layout).toContain('<AmbientEffects />')
    expect(ambient).toContain('<canvas className="global-mesh" aria-hidden="true" />')
    expect(ambient).toContain('function smoothNoise')
    expect(ambient).toContain('Math.random()')
    expect(ambient).toContain('createRadialGradient')
    expect(ambient).toContain('requestAnimationFrame')
    expect(ambient).toContain("document.addEventListener('visibilitychange', visibility)")
    expect(ambient).toContain("dataset.motion === 'reduzido'")
    expect(ambient).toContain('misturar(')
    expect(meshStyles).toContain('position: fixed;')
    expect(meshStyles).toContain('inset: 0;')
    expect(meshStyles).toContain('contain: strict;')
    expect(meshStyles).toContain('opacity: .64;')
    expect(meshStyles).toContain('@media (max-width: 760px)')
    expect(css).not.toContain('@keyframes global-mesh-drift')
    expect(css).not.toContain('background-position: 42% 36%')
    expect(meshStyles).not.toContain('mix-blend-mode')
  })

  it('respeita movimento reduzido e mantém o canvas atrás do conteúdo', () => {
    expect(css).toContain("[data-motion='reduzido'] .global-mesh")
    expect(css).toContain("[data-motion='reduzido'] .product-button-primary")
    expect(css).toContain('animation: none !important')
    expect(css).toContain('body > :not(.global-mesh)')
    expect(css).toContain('z-index: 1;')
  })

  it('revela cards em sequência sem deslocar o layout e mantém ações no fluxo', () => {
    expect(ambient).toContain('IntersectionObserver')
    expect(ambient).toContain("'main > *'")
    expect(css).toContain('.lr-reveal[data-revealed=\'true\']')
    expect(css).not.toContain('animation-timeline: view()')
    expect(css).toContain('.new-visit-form-footer {\n    position: static;')
    expect(css).toContain('scroll-behavior: auto;')
  })

  it('remove amarelo da paleta e mantém contraste nos tokens de aviso', () => {
    expect(css).not.toMatch(/#(?:E6A94F|A86A16)/i)
    expect(css).toContain('--accent: #8B5CF6;')
    expect(css).toContain('--accent: #C4B5FD;')
    expect(css).toContain('--brand: #7C3AED;')
    expect(css).toContain('--brand: #A78BFA;')
    expect(css).toContain('--action: #1E40AF;')
    expect(css).toContain('--action: #2563EB;')
    expect(css).toContain('background: linear-gradient(115deg, var(--action), var(--action-strong));')
    expect(css).toContain('--danger: #BD4053;')
  })

  it('mantém a camada de fundo atrás de todos os elementos da aplicação', () => {
    expect(css).toContain('body > :not(.global-mesh)')
    expect(css).toContain('z-index: 1;')
  })
})

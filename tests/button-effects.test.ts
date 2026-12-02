import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const layout = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8')

describe('estilo dos botões alinhado ao Doop', () => {
  it('usa uma faixa luminosa contínua em vez de trocar gradientes em quatro pontos', () => {
    expect(layout).not.toContain('button-effects.css')
    expect(css).not.toContain('--lr-btn-glow-angle')
    expect(css).toContain('@property --lr-edge-angle')
    expect(css).toContain('syntax: \'<angle>\'')
    expect(css).toContain('to { --lr-edge-angle: 360deg; }')
    expect(css).toContain('background: conic-gradient(')
    expect(css).toContain('from var(--lr-edge-angle)')
    expect(css).toContain('.btn-primary::before')
    expect(css).toContain('.btn-primary::after')
    expect(css).toContain('mask-composite: exclude')
    expect(css).toContain('animation: lr-edge-orbit 4.2s linear infinite')
    expect(css).not.toContain('background-image: radial-gradient(36% 50% at 100% 50%')
    expect((css.match(/\.btn-primary\s*\{/g) ?? []).length).toBe(1)
  })

  it('deixa o gradiente ambiente visível atrás do conteúdo do app', () => {
    expect(css).toContain('body::before')
    expect(css).toContain('z-index: 0;')
    expect(css).toContain('body > *')
    expect(css).toContain('z-index: 1;')
    expect(css).toContain('animation: ambient-drift 14s ease-in-out infinite alternate')
  })

  it('melhora legibilidade e toque no mobile sem forçar animação do sistema', () => {
    expect(css).toMatch(/\.app-mobile-nav \.app-nav-link\s*\{[^}]*font-size: 12px/s)
    expect(css).toMatch(/\.legal-section-paragraph\s*\{[^}]*font-size: 14px/s)
    expect(css).toMatch(/\.account-form-grid \.input[\s\S]*?font-size: 16px/)
    expect(css).toContain('min-height: 48px')
    expect(css).not.toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/)
    expect(css).toMatch(/\[data-motion=['"]reduzido['"]\]/)
    expect(css).toContain('animation-timeline: view()')
  })
})

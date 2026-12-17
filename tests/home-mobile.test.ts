import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

describe('homepage pública no celular', () => {
  const css = readFileSync(
    'src/app/(publico)/apresentacao/apresentacao.css',
    'utf8',
  )

  it('mantém a navegação sem corte e o cabeçalho sem roubar a altura da tela', () => {
    const bloco = css.slice(css.indexOf('@media (max-width: 759px)'))
    expect(bloco).toMatch(/\.lp-header\s*\{[^}]*position:\s*relative/)
    expect(bloco).toMatch(/\.lp-nav\s*\{[^}]*justify-content:\s*space-between/)
    expect(bloco).toMatch(/\.lp-nav\s*\{[^}]*overflow:\s*visible/)
  })

  it('compacta o cabeçalho nos tablets em pé sem sobrepor marca e navegação', () => {
    const blocoTablet = css.slice(css.indexOf('@media (min-width: 760px) and (max-width: 899px)'))
    expect(blocoTablet).toMatch(/\.lp-brand-copy small\s*\{\s*display:\s*none/)
    expect(blocoTablet).toMatch(/\.lp-nav-link\s*\{[^}]*font-size:\s*0\.82rem/)
    expect(blocoTablet).toMatch(/\.lp-header-inner\s*\{[^}]*gap:\s*0\.5rem/)
  })

  it('esconde o fio vertical dos passos e as etiquetas flutuantes sobre o mockup', () => {
    expect(css).toMatch(/\.lp-step-top::after\s*\{[^}]*display:\s*none/)
    expect(css).toMatch(/@media \(max-width: 899px\)\s*\{[^}]*\.lp-float\s*\{[^}]*display:\s*none/s)
  })

  it('deixa o botão principal do herói em linha própria para o texto não cortar', () => {
    expect(css).toMatch(
      /\.lp-hero-actions\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
    )
    expect(css).toMatch(/\.lp-hero-actions \.btn:first-child\s*\{[^}]*grid-column:\s*1 \/ -1/)
  })
})

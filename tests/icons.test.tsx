// @vitest-environment jsdom

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Icon, { type IconName } from '@/components/Icon'

const icons: IconName[] = [
  'layout-dashboard', 'file-check', 'file-text', 'history', 'clock-3', 'sliders-horizontal',
  'user-round', 'layers-3', 'moon', 'sparkles', 'globe-2', 'external-link',
  'download', 'copy', 'search', 'upload', 'image', 'refresh-cw',
  'check-circle', 'lock-keyhole', 'shield-check', 'info', 'wifi-off',
  'blocks', 'arrow-right', 'arrow-up-right', 'plus', 'camera', 'check', 'cookie',
  'eye', 'eye-off', 'loader-circle', 'x', 'grip-vertical', 'trash-2', 'users', 'user-plus', 'more-horizontal', 'crown', 'paperclip',
]

describe('sistema de ícones', () => {
  it('renderiza todos os ícones com a mesma grelha e traço vetorial', () => {
    const { container } = render(
      <>
        {icons.map((name) => <Icon key={name} name={name} />)}
      </>,
    )
    const rendered = [...container.querySelectorAll('svg')]
    expect(rendered).toHaveLength(icons.length)
    for (const svg of rendered) {
      expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')
      expect(svg.getAttribute('stroke')).toBe('currentColor')
      expect(svg.getAttribute('stroke-linecap')).toBe('round')
      expect(svg.getAttribute('stroke-linejoin')).toBe('round')
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.querySelector('*')).not.toBeNull()
    }
  })

  it('respeita o tamanho solicitado', () => {
    const { container } = render(<Icon name="search" size={17} />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('width')).toBe('17')
    expect(svg?.getAttribute('height')).toBe('17')
  })
})

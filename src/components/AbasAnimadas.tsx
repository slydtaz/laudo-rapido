'use client'

import type { CSSProperties } from 'react'

import Icon, { type IconName } from '@/components/Icon'

export type AbaAnimada = {
  id: string
  label: string
  icon?: IconName
}

/**
 * Abas com indicador deslizante. O indicador usa transform para manter a
 * animação no compositor; o número de abas e o índice ativo vêm por CSS vars.
 */
export default function AbasAnimadas({
  itens,
  ativo,
  aoSelecionar,
  ariaLabel,
  className = '',
}: {
  itens: AbaAnimada[]
  ativo: string
  aoSelecionar: (id: string) => void
  ariaLabel: string
  className?: string
}) {
  const activeIndex = Math.max(0, itens.findIndex((item) => item.id === ativo))
  const style = {
    '--lr-tab-count': itens.length,
    '--lr-tab-index': activeIndex,
  } as CSSProperties

  return (
    <div
      className={`lr-tabs ${className}`.trim()}
      role="tablist"
      aria-label={ariaLabel}
      style={style}
    >
      <span className="lr-tabs-indicator" aria-hidden="true" />
      {itens.map((item) => {
        const selecionado = item.id === ativo
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selecionado}
            onClick={() => aoSelecionar(item.id)}
          >
            {item.icon && <Icon name={item.icon} size={16} />}
            <span>{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}

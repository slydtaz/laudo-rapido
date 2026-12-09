'use client'

import { useState } from 'react'

import Icon from '@/components/Icon'

export default function BotaoCopiar({
  valor,
  rotulo = 'Copiar',
  copiadoRotulo = 'Copiado',
  className = 'product-button',
  ariaLabel,
}: {
  valor: string
  rotulo?: string
  copiadoRotulo?: string
  className?: string
  ariaLabel?: string
}) {
  const [copiado, setCopiado] = useState(false)
  const [falhou, setFalhou] = useState(false)

  async function copiar() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(valor)
      } else {
        // Fallback para contextos sem Clipboard API (HTTP, WebViews antigas).
        const area = document.createElement('textarea')
        area.value = valor
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        area.remove()
      }
      setCopiado(true)
      setFalhou(false)
      window.setTimeout(() => setCopiado(false), 2200)
    } catch {
      setFalhou(true)
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => void copiar()}
      aria-label={ariaLabel ?? rotulo}
      title={falhou ? 'Selecione o texto e copie manualmente.' : rotulo}
    >
      <Icon name={copiado ? 'check' : 'copy'} size={15} />
      {falhou ? 'Copie manualmente' : copiado ? copiadoRotulo : rotulo}
    </button>
  )
}

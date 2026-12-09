'use client'

import Link from 'next/link'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'

import Icon, { type IconName } from '@/components/Icon'

export type AbaAnimada = {
  id: string
  label: string
  icon?: IconName
  /** Quando informado, a aba navega para a rota em vez de trocar estado local. */
  href?: string
}

/**
 * Abas com indicador deslizante. A posição e a largura do indicador são
 * medidas no DOM para funcionar com rótulos de tamanhos diferentes, zoom e
 * rolagem horizontal. A animação continua no compositor via transform.
 */
export default function AbasAnimadas({
  itens,
  ativo,
  aoSelecionar,
  ariaLabel,
  className = '',
  navegacao = false,
}: {
  itens: AbaAnimada[]
  ativo: string
  aoSelecionar: (id: string) => void
  ariaLabel: string
  className?: string
  navegacao?: boolean
}) {
  const listaRef = useRef<HTMLDivElement>(null)
  const [indicador, setIndicador] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  )
  const activeIndex = Math.max(0, itens.findIndex((item) => item.id === ativo))
  const seletorAbas = navegacao ? 'a.lr-tab-link' : '[role="tab"]'

  const medir = useCallback(() => {
    const lista = listaRef.current
    if (!lista) return
    const abas = lista.querySelectorAll<HTMLElement>(seletorAbas)
    const aba = abas[activeIndex]
    if (!aba) return
    setIndicador({
      x: aba.offsetLeft,
      y: aba.offsetTop,
      w: aba.offsetWidth,
      h: aba.offsetHeight,
    })
  }, [activeIndex, seletorAbas])

  useLayoutEffect(() => {
    medir()
  }, [medir, itens.length])

  useEffect(() => {
    const lista = listaRef.current
    if (!lista || typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(() => medir())
    observador.observe(lista)
    lista.querySelectorAll<HTMLElement>(seletorAbas).forEach((aba) => observador.observe(aba))
    return () => observador.disconnect()
  }, [medir, itens.length, seletorAbas])

  function aoTeclar(evento: KeyboardEvent<HTMLDivElement>) {
    if (navegacao) return
    const teclas = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!teclas.includes(evento.key)) return
    evento.preventDefault()

    let proximo = activeIndex
    if (evento.key === 'ArrowRight') proximo = (activeIndex + 1) % itens.length
    if (evento.key === 'ArrowLeft') proximo = (activeIndex - 1 + itens.length) % itens.length
    if (evento.key === 'Home') proximo = 0
    if (evento.key === 'End') proximo = itens.length - 1

    const item = itens[proximo]
    if (!item) return
    if (!item.href) aoSelecionar(item.id)

    const abas = listaRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')
    abas?.[proximo]?.focus()
  }

  const style = {
    '--lr-tab-count': itens.length,
    '--lr-tab-index': activeIndex,
    ...(indicador
      ? {
          '--lr-tab-x': `${indicador.x}px`,
          '--lr-tab-y': `${indicador.y}px`,
          '--lr-tab-w': `${indicador.w}px`,
          '--lr-tab-h': `${indicador.h}px`,
        }
      : {}),
  } as CSSProperties

  return (
    <div
      ref={listaRef}
      className={`lr-tabs ${className}`.trim()}
      role={navegacao ? 'navigation' : 'tablist'}
      aria-label={ariaLabel}
      style={style}
      onKeyDown={navegacao ? undefined : aoTeclar}
    >
      <span className="lr-tabs-indicator" aria-hidden="true" />
      {itens.map((item) => {
        const selecionado = item.id === ativo
        const conteudo = (
          <>
            {item.icon && <Icon name={item.icon} size={16} />}
            <span>{item.label}</span>
          </>
        )

        if (item.href) {
          return (
            <Link
              key={item.id}
              href={item.href}
              role={navegacao ? undefined : 'tab'}
              aria-selected={navegacao ? undefined : selecionado}
              aria-current={navegacao && selecionado ? 'page' : undefined}
              tabIndex={navegacao ? undefined : selecionado ? 0 : -1}
              className="lr-tab-link"
            >
              {conteudo}
            </Link>
          )
        }

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selecionado}
            tabIndex={selecionado ? 0 : -1}
            onClick={() => aoSelecionar(item.id)}
          >
            {conteudo}
          </button>
        )
      })}
    </div>
  )
}

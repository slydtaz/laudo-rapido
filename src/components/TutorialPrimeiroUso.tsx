'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'

import Icon from '@/components/Icon'

const CHAVE = 'laudo-rapido:tutorial:v1'
const EVENTO = 'laudo-rapido:tutorial:iniciar'

type Passo = {
  alvo: string
  titulo: string
  texto: string
}

type Medida = { top: number; left: number; width: number; height: number }
type Posicao = { top: number; left: number; acima: boolean }

const PASSOS_DESKTOP: Passo[] = [
  {
    alvo: '.app-sidebar-cta',
    titulo: 'Registre sua primeira visita',
    texto:
      'Comece por aqui. Em poucos passos você captura fotos, colhe a assinatura e gera o laudo.',
  },
  {
    alvo: '.app-sidebar a[href="/laudos"]',
    titulo: 'Seus laudos ficam aqui',
    texto:
      'Abra Laudos para consultar o histórico, compartilhar com o cliente e baixar o PDF.',
  },
  {
    alvo: '.app-org-trigger',
    titulo: 'Troque de organização',
    texto:
      'Use este seletor para alternar entre organizações e ver os dados de cada uma.',
  },
  {
    alvo: '.app-sidebar a[href="/configuracoes"]',
    titulo: 'Deixe do seu jeito',
    texto:
      'Em Configurações você muda tema, paleta, idioma, efeitos e pode repetir este tutorial.',
  },
  {
    alvo: '.rodape-legal',
    titulo: 'Privacidade sempre à mão',
    texto: 'Privacidade, termos e cookies ficam no rodapé de todas as páginas.',
  },
]

const PASSOS_MOBILE: Passo[] = [
  {
    alvo: '.app-mobile-nav',
    titulo: 'Navegue pelo app',
    texto:
      'A barra inferior leva às áreas principais. Toque em Mais para ver o restante.',
  },
  {
    alvo: '.app-mobile-nav .app-mais',
    titulo: 'Tudo em um lugar',
    texto:
      'Em Mais ficam organização, conta, configurações e as preferências de tema e idioma.',
  },
  {
    alvo: '.rodape-legal',
    titulo: 'Privacidade sempre à mão',
    texto: 'Privacidade, termos e cookies ficam no rodapé de todas as páginas.',
  },
]

function semMovimento() {
  if (typeof window === 'undefined') return false
  return (
    document.documentElement.dataset.motion === 'reduzido' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function passosVisiveis(): Passo[] {
  if (typeof window === 'undefined') return PASSOS_DESKTOP
  const base = window.matchMedia('(max-width: 860px)').matches
    ? PASSOS_MOBILE
    : PASSOS_DESKTOP
  const visiveis = base.filter((passo) => {
    const el = document.querySelector<HTMLElement>(passo.alvo)
    if (!el) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
  return visiveis.length ? visiveis : base
}

/**
 * Tour de primeiro uso: escurece a página, recorta o elemento em destaque e
 * mostra um cartão com o próximo passo. Não bloqueia o servidor nem depende de
 * rota; o estado fica só no aparelho.
 */
export default function TutorialPrimeiroUso() {
  const [ativo, setAtivo] = useState(false)
  const [indice, setIndice] = useState(0)
  const [passos, setPassos] = useState<Passo[]>(PASSOS_DESKTOP)
  const [medida, setMedida] = useState<Medida | null>(null)
  const [posicao, setPosicao] = useState<Posicao>({ top: 96, left: 12, acima: false })
  const cartaoRef = useRef<HTMLDivElement>(null)
  const primarioRef = useRef<HTMLButtonElement>(null)
  const retornoFoco = useRef<HTMLElement | null>(null)

  const finalizar = useCallback(() => {
    try {
      window.localStorage.setItem(
        CHAVE,
        JSON.stringify({ concluido: true, versao: 1 }),
      )
    } catch {
      // Sem armazenamento: o tutorial volta na próxima sessão.
    }
    setAtivo(false)
    setIndice(0)
    retornoFoco.current?.focus?.({ preventScroll: true })
    retornoFoco.current = null
  }, [])

  const iniciar = useCallback(() => {
    const lista = passosVisiveis()
    retornoFoco.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPassos(lista)
    setIndice(0)
    setAtivo(true)
  }, [])

  useEffect(() => {
    let cancelado = false
    let timer: ReturnType<typeof setTimeout> | undefined

    try {
      const bruto = window.localStorage.getItem(CHAVE)
      const dados = bruto ? (JSON.parse(bruto) as { concluido?: boolean }) : null
      if (!dados?.concluido) {
        timer = setTimeout(() => {
          if (!cancelado) iniciar()
        }, 900)
      }
    } catch {
      timer = setTimeout(() => {
        if (!cancelado) iniciar()
      }, 900)
    }

    const aoIniciar = () => iniciar()
    window.addEventListener(EVENTO, aoIniciar)
    return () => {
      cancelado = true
      if (timer) clearTimeout(timer)
      window.removeEventListener(EVENTO, aoIniciar)
    }
  }, [iniciar])

  const medir = useCallback(() => {
    const passo = passos[indice]
    if (!passo) return
    const el = document.querySelector<HTMLElement>(passo.alvo)
    if (!el) {
      setMedida(null)
      return
    }

    const r = el.getBoundingClientRect()
    const margem = 12
    const largura = Math.min(348, window.innerWidth - margem * 2)
    const alturaEstimada = 210
    const acima = r.bottom + alturaEstimada > window.innerHeight && r.top > alturaEstimada

    setMedida({ top: r.top, left: r.left, width: r.width, height: r.height })
    setPosicao({
      top: acima ? r.top - 12 : r.bottom + 14,
      left: Math.max(
        margem,
        Math.min(r.left + r.width / 2 - largura / 2, window.innerWidth - largura - margem),
      ),
      acima,
    })
  }, [indice, passos])

  useEffect(() => {
    if (!ativo) return
    const passo = passos[indice]
    const el = passo ? document.querySelector<HTMLElement>(passo.alvo) : null
    if (el) {
      el.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: semMovimento() ? 'auto' : 'smooth',
      })
    }

    const timer = setTimeout(() => {
      medir()
      primarioRef.current?.focus({ preventScroll: true })
    }, 320)
    window.addEventListener('resize', medir)
    window.addEventListener('scroll', medir, true)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', medir)
      window.removeEventListener('scroll', medir, true)
    }
  }, [ativo, indice, passos, medir])

  const avancar = useCallback(() => {
    if (indice >= passos.length - 1) finalizar()
    else setIndice(indice + 1)
  }, [indice, passos.length, finalizar])

  const voltar = useCallback(() => {
    setIndice((atual) => Math.max(0, atual - 1))
  }, [])

  useEffect(() => {
    if (!ativo) return

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        finalizar()
        return
      }
      if (evento.key === 'ArrowRight' || evento.key === 'Enter') {
        evento.preventDefault()
        avancar()
        return
      }
      if (evento.key === 'ArrowLeft') {
        evento.preventDefault()
        voltar()
        return
      }
      if (evento.key === 'Tab') {
        const botoes = Array.from(
          cartaoRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [],
        )
        if (!botoes.length) return
        const atual = botoes.indexOf(document.activeElement as HTMLButtonElement)
        const proximo = evento.shiftKey
          ? atual <= 0
            ? botoes.length - 1
            : atual - 1
          : (atual + 1) % botoes.length
        evento.preventDefault()
        botoes[proximo]?.focus()
      }
    }

    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [ativo, avancar, finalizar, voltar])

  if (!ativo) return null

  const passo = passos[indice]
  if (!passo) return null
  const ultimo = indice >= passos.length - 1

  return (
    <div className="tutorial-root">
      <div
        className="tutorial-bloqueio"
        aria-hidden="true"
        style={{ background: medida ? undefined : 'rgb(7 10 14 / 62%)' }}
      />
      {medida && (
        <div
          className="tutorial-foco"
          aria-hidden="true"
          style={{
            top: medida.top - 8,
            left: medida.left - 8,
            width: medida.width + 16,
            height: medida.height + 16,
          }}
        />
      )}
      <div
        ref={cartaoRef}
        className="tutorial-cartao"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-titulo"
        style={
          {
            top: posicao.top,
            left: posicao.left,
            transform: posicao.acima ? 'translateY(-100%)' : undefined,
          } as CSSProperties
        }
      >
        <div className="tutorial-cabecalho">
          <span className="tutorial-kicker">
            <Icon name="sparkles" size={14} /> Primeiros passos
          </span>
          <span className="tutorial-contagem">
            {indice + 1} de {passos.length}
          </span>
        </div>
        <h2 id="tutorial-titulo">{passo.titulo}</h2>
        <p>{passo.texto}</p>
        <div className="tutorial-progresso" aria-hidden="true">
          {passos.map((_, posicaoPasso) => (
            <span
              key={posicaoPasso}
              className={posicaoPasso === indice ? 'is-atual' : undefined}
            />
          ))}
        </div>
        <div className="tutorial-acoes">
          <button type="button" className="tutorial-pular" onClick={finalizar}>
            Pular
          </button>
          <div>
            {indice > 0 && (
              <button type="button" className="btn btn-ghost" onClick={voltar}>
                Anterior
              </button>
            )}
            <button ref={primarioRef} type="button" className="btn btn-primary" onClick={avancar}>
              {ultimo ? 'Concluir' : 'Próximo'}
              <Icon name="arrow-right" size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

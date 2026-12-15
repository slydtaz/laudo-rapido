'use client'

import { useActionState, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

import { enviarRelato } from '@/app/(app)/feedback/acoes'
import Icon from '@/components/Icon'
import type { EstadoRelato } from '@/lib/relatos/tipos'
import type { ChaveTexto } from '@/lib/i18n/textos/ptbr'
import { useT, type Tradutor } from '@/lib/i18n/useT'

const ESTADO_INICIAL: EstadoRelato = { ok: false, codigo: 'inicial' }

const CATEGORIAS: Array<{
  valor: 'erro' | 'melhoria' | 'reclamacao' | 'outro'
  rotulo: ChaveTexto
  dica: ChaveTexto
}> = [
  { valor: 'erro', rotulo: 'feedbackErro', dica: 'feedbackErroDica' },
  { valor: 'melhoria', rotulo: 'feedbackMelhoria', dica: 'feedbackMelhoriaDica' },
  { valor: 'reclamacao', rotulo: 'feedbackReclamacao', dica: 'feedbackReclamacaoDica' },
  { valor: 'outro', rotulo: 'feedbackOutro', dica: 'feedbackOutroDica' },
]

function mensagemErro(codigo: EstadoRelato['codigo'], t: Tradutor): string {
  switch (codigo) {
    case 'validacao':
      return t('feedbackErroValidacao')
    case 'sessao':
      return t('feedbackErroSessao')
    case 'limite':
      return t('feedbackErroLimite')
    default:
      return t('feedbackErroFalha')
  }
}

function Formulario({
  pathname,
  categoriaInicial,
  tituloInicial,
  aoConcluir,
}: {
  pathname: string
  categoriaInicial: string
  tituloInicial: string
  aoConcluir: (protocolo: string) => void
}) {
  const t = useT()
  const [estado, acao, pendente] = useActionState(enviarRelato, ESTADO_INICIAL)

  useEffect(() => {
    if (estado.ok && estado.codigo === 'ok') {
      aoConcluir(estado.protocolo || '—')
    }
  }, [estado, aoConcluir])

  return (
    <form action={acao} className="feedback-form">
      <input type="hidden" name="pagina" value={pathname} />
      <div className="feedback-honeypot" aria-hidden="true">
        <label htmlFor="feedback-site">Não preencha</label>
        <input id="feedback-site" name="site" tabIndex={-1} autoComplete="off" />
      </div>

      {estado.codigo !== 'inicial' && estado.codigo !== 'ok' && (
        <p className="feedback-erro" role="alert">
          <Icon name="info" size={16} />
          <span>{mensagemErro(estado.codigo, t)}</span>
        </p>
      )}

      <fieldset className="feedback-categorias">
        <legend className="label">{t('feedbackCategoria')}</legend>
        <div className="feedback-categoria-grid">
          {CATEGORIAS.map((categoria) => (
            <label key={categoria.valor} className="feedback-categoria">
              <input
                type="radio"
                name="categoria"
                value={categoria.valor}
                defaultChecked={categoria.valor === categoriaInicial}
                required
              />
              <span>
                <strong>{t(categoria.rotulo)}</strong>
                <small>{t(categoria.dica)}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="feedback-campo">
        <label htmlFor="feedback-titulo" className="label">{t('feedbackAssunto')}</label>
        <input
          id="feedback-titulo"
          name="titulo"
          className="input"
          required
          minLength={3}
          maxLength={120}
          defaultValue={tituloInicial}
          placeholder={t('feedbackAssuntoPlaceholder')}
          autoComplete="off"
        />
      </div>

      <div className="feedback-campo">
        <label htmlFor="feedback-descricao" className="label">{t('feedbackDescricao')}</label>
        <textarea
          id="feedback-descricao"
          name="descricao"
          className="input feedback-textarea"
          required
          minLength={10}
          maxLength={4000}
          rows={7}
          placeholder={t('feedbackDescricaoPlaceholder')}
        />
      </div>

      <div className="feedback-campo">
        <label htmlFor="feedback-contato" className="label">{t('feedbackContato')}</label>
        <input
          id="feedback-contato"
          name="contato"
          type="email"
          className="input"
          maxLength={160}
          placeholder="voce@exemplo.com"
          autoComplete="email"
        />
        <p className="feedback-dica">{t('feedbackContatoDica')}</p>
      </div>

      <p className="feedback-dica feedback-pagina">
        <Icon name="external-link" size={14} />
        <span>{t('feedbackPagina')}: <code>{pathname}</code></span>
      </p>

      <div className="feedback-rodape">
        <p className="feedback-dica">
          <Icon name="lock-keyhole" size={14} />
          <span>{t('feedbackPrivacidade')}</span>
        </p>
        <button type="submit" className="btn btn-primary feedback-enviar" disabled={pendente}>
          <Icon name="message-square" size={16} />
          {pendente ? t('feedbackEnviando') : t('feedbackEnviar')}
        </button>
      </div>
    </form>
  )
}

const CATEGORIAS_VALIDAS = ['erro', 'melhoria', 'reclamacao', 'outro']

export default function FormularioFeedback() {
  const t = useT()
  const pathname = usePathname() || '/feedback'
  const [chave, setChave] = useState(0)
  const [ultimoProtocolo, setUltimoProtocolo] = useState<string | null>(null)
  const [prefill, setPrefill] = useState({ categoria: 'erro', titulo: '' })

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const categoria = params.get('categoria') || ''
      const titulo = (params.get('assunto') || '').replace(/\s+/g, ' ').trim().slice(0, 120)
      if (CATEGORIAS_VALIDAS.includes(categoria) || titulo) {
        setPrefill({
          categoria: CATEGORIAS_VALIDAS.includes(categoria) ? categoria : 'erro',
          titulo,
        })
      }
    } catch {
      // Sem query string válida, o formulário abre com os valores padrão.
    }
  }, [])

  return (
    <main className="feedback-page">
      <header className="feedback-page-heading">
        <div>
          <p className="eyebrow">{t('appNome')}</p>
          <h1>{t('feedbackTitulo')}</h1>
          <p>{t('feedbackSubtitulo')}</p>
        </div>
      </header>

      <section className="feedback-card" aria-labelledby="feedback-card-titulo">
        <div className="feedback-card-topo">
          <span className="feedback-card-icone" aria-hidden="true">
            <Icon name="message-square" size={19} />
          </span>
          <div>
            <h2 id="feedback-card-titulo">{t('feedbackCategoria')}</h2>
            <p>{t('feedbackPrivacidade')}</p>
          </div>
        </div>

        {ultimoProtocolo ? (
          <div className="feedback-sucesso" role="status">
            <span className="feedback-sucesso-icone" aria-hidden="true">
              <Icon name="check-circle" size={20} />
            </span>
            <div>
              <strong>{t('feedbackSucesso')}</strong>
              {ultimoProtocolo !== '—' && (
                <p>{t('feedbackSucessoProtocolo', { id: ultimoProtocolo })}</p>
              )}
              <p>{t('feedbackSucessoDetalhe')}</p>
            </div>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => {
                setUltimoProtocolo(null)
                setPrefill({ categoria: 'erro', titulo: '' })
                setChave((valor) => valor + 1)
              }}
            >
              {t('feedbackNovo')}
            </button>
          </div>
        ) : (
          <Formulario
            key={`${chave}:${prefill.categoria}:${prefill.titulo}`}
            pathname={pathname}
            categoriaInicial={prefill.categoria}
            tituloInicial={prefill.titulo}
            aoConcluir={setUltimoProtocolo}
          />
        )}
      </section>
    </main>
  )
}

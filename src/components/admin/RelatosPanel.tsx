'use client'

import { useMemo, useState } from 'react'

import { atualizarRelato } from '@/app/admin/acoes'

export type RelatoLinha = {
  id: string
  categoria: string
  categoriaRotulo: string
  status: string
  titulo: string
  descricao: string
  pagina: string
  contato: string | null
  autorEmail: string | null
  userAgent: string
  criadoEmLabel: string
  emailStatus: string
  emailErro: string | null
}

export type FiltrosRelatos = {
  q: string
  categoria: string
  status: string
}

const STATUS: Array<{ id: string; rotulo: string }> = [
  { id: 'novo', rotulo: 'Novo' },
  { id: 'em-analise', rotulo: 'Em análise' },
  { id: 'resolvido', rotulo: 'Resolvido' },
  { id: 'arquivado', rotulo: 'Arquivado' },
]

const EMAIL_STATUS: Record<string, string> = {
  enviado: 'E-mail enviado',
  pendente: 'E-mail pendente',
  falhou: 'Falha no e-mail',
  'nao-configurado': 'E-mail não configurado',
}

function sincronizarUrl(filtros: FiltrosRelatos) {
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('aba', 'relatos')
    for (const chave of ['q', 'categoria', 'status'] as const) {
      const valor = filtros[chave].trim()
      if (valor) url.searchParams.set(chave, valor)
      else url.searchParams.delete(chave)
    }
    window.history.replaceState(window.history.state, '', url)
  } catch {
    // O filtro continua funcionando mesmo sem atualizar a URL.
  }
}

/** Lista de relatos recebidos pelo site, com filtros locais e troca de status. */
export default function RelatosPanel({
  relatos,
  categorias,
  iniciais,
}: {
  relatos: RelatoLinha[]
  categorias: Array<{ id: string; rotulo: string }>
  iniciais: FiltrosRelatos
}) {
  const [filtros, setFiltros] = useState<FiltrosRelatos>(iniciais)
  const buscaMin = filtros.q.trim().toLowerCase()

  const filtrados = useMemo(
    () =>
      relatos.filter((relato) => {
        const combinaBusca =
          !buscaMin ||
          [
            relato.titulo,
            relato.descricao,
            relato.pagina,
            relato.autorEmail ?? '',
            relato.contato ?? '',
            relato.categoriaRotulo,
          ].some((valor) => valor.toLowerCase().includes(buscaMin))
        const combinaCategoria = !filtros.categoria || relato.categoria === filtros.categoria
        const combinaStatus = !filtros.status || relato.status === filtros.status
        return combinaBusca && combinaCategoria && combinaStatus
      }),
    [relatos, buscaMin, filtros.categoria, filtros.status],
  )

  function atualizar(patch: Partial<FiltrosRelatos>) {
    const proximos = { ...filtros, ...patch }
    setFiltros(proximos)
    sincronizarUrl(proximos)
  }

  const temFiltro = Boolean(filtros.q || filtros.categoria || filtros.status)

  return (
    <>
      <form className="admin-filtros" onSubmit={(evento) => evento.preventDefault()}>
        <label>
          Pesquisar relatos
          <input
            name="q"
            value={filtros.q}
            onChange={(evento) => atualizar({ q: evento.target.value })}
            placeholder="Assunto, descrição, autor ou página"
          />
        </label>
        <label>
          Categoria
          <select
            name="categoria"
            value={filtros.categoria}
            onChange={(evento) => atualizar({ categoria: evento.target.value })}
          >
            <option value="">Todas</option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>{categoria.rotulo}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            name="status"
            value={filtros.status}
            onChange={(evento) => atualizar({ status: evento.target.value })}
          >
            <option value="">Todos</option>
            {STATUS.map((status) => (
              <option key={status.id} value={status.id}>{status.rotulo}</option>
            ))}
          </select>
        </label>
        {temFiltro && (
          <button
            type="button"
            className="admin-filtro-limpar"
            onClick={() => atualizar({ q: '', categoria: '', status: '' })}
          >
            Limpar
          </button>
        )}
      </form>

      <section className="admin-card">
        <header>
          <h2>Relatos recebidos</h2>
          <span>{filtrados.length} de {relatos.length} relato(s)</span>
        </header>
        {filtrados.length === 0 ? (
          <p className="admin-vazio">
            {relatos.length === 0
              ? 'Nenhum relato recebido ainda.'
              : 'Nenhum relato encontrado para os filtros.'}
          </p>
        ) : (
          <div className="admin-relato-lista">
            {filtrados.map((relato) => (
              <article key={relato.id} className="admin-relato">
                <div className="admin-relato-top">
                  <div>
                    <h3>{relato.titulo}</h3>
                    <small>{relato.criadoEmLabel}</small>
                  </div>
                  <div className="admin-relato-badges">
                    <span className="admin-relato-pill">{relato.categoriaRotulo}</span>
                    <span className={`admin-relato-pill is-${relato.status}`}>
                      {STATUS.find((item) => item.id === relato.status)?.rotulo ?? relato.status}
                    </span>
                    <span className={`admin-relato-pill is-email-${relato.emailStatus}`}>
                      {EMAIL_STATUS[relato.emailStatus] ?? relato.emailStatus}
                    </span>
                  </div>
                </div>

                <p className="admin-relato-desc">{relato.descricao}</p>

                <dl className="admin-tech">
                  <div><dt>Protocolo</dt><dd><code>{relato.id}</code></dd></div>
                  <div><dt>Autor</dt><dd>{relato.autorEmail || '—'}</dd></div>
                  <div><dt>Contato</dt><dd>{relato.contato || relato.autorEmail || '—'}</dd></div>
                  <div><dt>Página</dt><dd>{relato.pagina || '—'}</dd></div>
                  <div><dt>User-Agent</dt><dd>{relato.userAgent || '—'}</dd></div>
                  {relato.emailErro && (
                    <div><dt>Erro do e-mail</dt><dd>{relato.emailErro}</dd></div>
                  )}
                </dl>

                <form action={atualizarRelato} className="admin-relato-acao">
                  <input type="hidden" name="id" value={relato.id} />
                  <label>
                    Status
                    <select name="status" defaultValue={relato.status}>
                      {STATUS.map((status) => (
                        <option key={status.id} value={status.id}>{status.rotulo}</option>
                      ))}
                    </select>
                  </label>
                  <button type="submit" className="admin-btn admin-btn-secundario">
                    Atualizar status
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

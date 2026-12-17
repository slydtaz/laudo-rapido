'use client'

import { useMemo, useState } from 'react'

import { bloquearIpAuditoria } from '@/app/admin/acoes'

export type EventoAuditoria = {
  id: string
  quando: string
  categoria: string
  tipo: string
  severidade: string
  ipHash: string
  ipMascara: string
  detalhe: string
}

export type FiltrosAuditoria = {
  q: string
  tipo: string
  categoria: string
  severidade: string
}

const SEVERIDADES = ['critico', 'alto', 'medio', 'baixo', 'info']

function sincronizarUrl(filtros: FiltrosAuditoria) {
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('aba', 'auditoria')
    for (const chave of ['q', 'tipo', 'categoria', 'severidade'] as const) {
      const valor = filtros[chave].trim()
      if (valor) url.searchParams.set(chave, valor)
      else url.searchParams.delete(chave)
    }
    window.history.replaceState(window.history.state, '', url)
  } catch {
    // Filtro funciona mesmo se a URL não puder ser atualizada.
  }
}

/** Auditoria com busca e filtros no cliente: nada recarrega o servidor. */
export default function AuditoriaPanel({
  eventos,
  categorias,
  tipos,
  iniciais,
  bloqueados = [],
}: {
  eventos: EventoAuditoria[]
  categorias: Array<{ id: string; rotulo: string }>
  tipos: string[]
  iniciais: FiltrosAuditoria
  bloqueados?: string[]
}) {
  const [filtros, setFiltros] = useState<FiltrosAuditoria>(iniciais)
  const hashesBloqueados = useMemo(() => new Set(bloqueados), [bloqueados])
  const rotuloCategoria = useMemo(
    () => new Map(categorias.map((categoria) => [categoria.id, categoria.rotulo])),
    [categorias],
  )
  const buscaMin = filtros.q.trim().toLowerCase()

  const filtrados = useMemo(
    () =>
      eventos.filter((evento) => {
        const rotulo = rotuloCategoria.get(evento.categoria) ?? ''
        const combinaBusca =
          !buscaMin ||
          [
            evento.tipo,
            evento.detalhe,
            evento.ipMascara,
            evento.ipHash,
            evento.categoria,
            rotulo,
          ].some((valor) => valor.toLowerCase().includes(buscaMin))
        const combinaTipo = !filtros.tipo || evento.tipo === filtros.tipo
        const combinaSeveridade =
          !filtros.severidade || evento.severidade === filtros.severidade
        const combinaCategoria =
          !filtros.categoria || evento.categoria === filtros.categoria
        return combinaBusca && combinaTipo && combinaSeveridade && combinaCategoria
      }),
    [eventos, buscaMin, filtros.tipo, filtros.severidade, filtros.categoria, rotuloCategoria],
  )

  function atualizar(patch: Partial<FiltrosAuditoria>) {
    const proximos = { ...filtros, ...patch }
    setFiltros(proximos)
    sincronizarUrl(proximos)
  }

  const temFiltro = Boolean(
    filtros.q || filtros.tipo || filtros.categoria || filtros.severidade,
  )

  return (
    <>
      <form className="admin-filtros" onSubmit={(evento) => evento.preventDefault()}>
        <label>
          Pesquisar
          <input
            name="q"
            value={filtros.q}
            onChange={(evento) => atualizar({ q: evento.target.value })}
            placeholder="Tipo, detalhe, IP ou hash"
          />
        </label>
        <label>
          Tipo
          <select
            name="tipo"
            value={filtros.tipo}
            onChange={(evento) => atualizar({ tipo: evento.target.value })}
          >
            <option value="">Todos</option>
            {tipos.map((tipo) => (
              <option key={tipo} value={tipo}>{tipo}</option>
            ))}
          </select>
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
          Severidade
          <select
            name="severidade"
            value={filtros.severidade}
            onChange={(evento) => atualizar({ severidade: evento.target.value })}
          >
            <option value="">Todas</option>
            {SEVERIDADES.map((severidade) => (
              <option key={severidade} value={severidade}>{severidade}</option>
            ))}
          </select>
        </label>
        {temFiltro && (
          <button
            type="button"
            className="admin-filtro-limpar"
            onClick={() =>
              atualizar({ q: '', tipo: '', categoria: '', severidade: '' })
            }
          >
            Limpar
          </button>
        )}
      </form>
      <section className="admin-card">
        <header>
          <h2>Auditoria do admin</h2>
          <span>{filtrados.length} de {eventos.length} evento(s)</span>
        </header>
        {filtrados.length === 0 ? (
          <p className="admin-vazio">
            {eventos.length === 0
              ? 'Nenhum evento registrado ainda.'
              : 'Nenhum evento encontrado para os filtros.'}
          </p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Quando</th>
                <th>Categoria</th>
                <th>Tipo</th>
                <th>Severidade</th>
                <th>IP</th>
                <th>Detalhe</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((evento) => (
                <tr key={evento.id}>
                  <td>{evento.quando}</td>
                  <td>{evento.categoria}</td>
                  <td>{evento.tipo}</td>
                  <td>
                    <span className={`admin-sev admin-sev-${evento.severidade}`} />
                    {evento.severidade}
                  </td>
                  <td>
                    <code>{evento.ipMascara}</code>
                    <small className="admin-ip-hash" title={evento.ipHash}>
                      {evento.ipHash.slice(0, 12)}…
                    </small>
                  </td>
                  <td>{evento.detalhe}</td>
                  <td>
                    {hashesBloqueados.has(evento.ipHash) ? (
                      <span className="admin-relato-pill is-novo">Bloqueado</span>
                    ) : (
                      <form action={bloquearIpAuditoria} className="admin-auditoria-bloquear">
                        <input type="hidden" name="ipHash" value={evento.ipHash} />
                        <input type="hidden" name="ipMascara" value={evento.ipMascara} />
                        <input
                          type="hidden"
                          name="motivo"
                          value={`Bloqueio pela auditoria: ${evento.tipo}`}
                        />
                        <select name="horas" defaultValue="24" aria-label="Duração do bloqueio">
                          <option value="1">1h</option>
                          <option value="24">24h</option>
                          <option value="168">7 dias</option>
                          <option value="720">30 dias</option>
                          <option value="0">Permanente</option>
                        </select>
                        <button type="submit" className="admin-btn admin-btn-perigo">
                          Bloquear
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}

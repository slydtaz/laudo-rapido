'use client'

import { useMemo, useState } from 'react'

import { bloquearIp, desbloquearIp } from '@/app/admin/acoes'

export type BloqueioLinha = {
  ipHash: string
  ipMascara: string
  motivo: string
  criadoPor: string
  criadoEmLabel: string
  expiraLabel: string
  permanente: boolean
}

function sincronizarBusca(busca: string) {
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('aba', 'ips')
    if (busca.trim()) url.searchParams.set('q', busca)
    else url.searchParams.delete('q')
    window.history.replaceState(window.history.state, '', url)
  } catch {
    // A busca funciona mesmo sem atualizar a URL.
  }
}

/** Bloqueios de IP com busca local; bloquear/desbloquear seguem em server actions. */
export default function BloqueiosPanel({
  bloqueios,
  buscaInicial,
}: {
  bloqueios: BloqueioLinha[]
  buscaInicial: string
}) {
  const [busca, setBusca] = useState(buscaInicial)
  const buscaMin = busca.trim().toLowerCase()

  const filtrados = useMemo(
    () =>
      bloqueios.filter((bloqueio) => {
        if (!buscaMin) return true
        return [
          bloqueio.ipMascara,
          bloqueio.motivo,
          bloqueio.criadoPor,
          bloqueio.ipHash,
        ].some((valor) => valor.toLowerCase().includes(buscaMin))
      }),
    [bloqueios, buscaMin],
  )

  function atualizarBusca(valor: string) {
    setBusca(valor)
    sincronizarBusca(valor)
  }

  return (
    <>
      <div className="admin-filtros">
        <label>
          Pesquisar bloqueios
          <input
            name="q"
            value={busca}
            onChange={(evento) => atualizarBusca(evento.target.value)}
            placeholder="IP mascarado, hash, motivo ou autor"
          />
        </label>
        {busca && (
          <button
            type="button"
            className="admin-filtro-limpar"
            onClick={() => atualizarBusca('')}
          >
            Limpar
          </button>
        )}
      </div>
      <section className="admin-card">
        <header><h2>Bloquear IP</h2></header>
        <p className="admin-nota">
          O IP completo não é exibido nem armazenado no painel por privacidade. Para bloquear um
          IP visto na auditoria, use o botão <strong>Bloquear</strong> na linha do evento — o
          bloqueio usa o hash. Use o campo abaixo apenas se tiver o IP completo obtido em outro
          log.
        </p>
        <form action={bloquearIp} className="admin-form">
          <label>IP<input name="ip" placeholder="203.0.113.10" required /></label>
          <label>Motivo<input name="motivo" placeholder="Tentativas de login" required maxLength={300} /></label>
          <label>
            Duração
            <select name="horas" defaultValue="24">
              <option value="1">1h</option>
              <option value="24">24h</option>
              <option value="168">7 dias</option>
              <option value="720">30 dias</option>
              <option value="0">Permanente</option>
            </select>
          </label>
          <button type="submit" className="admin-btn admin-btn-primary">Bloquear</button>
        </form>
      </section>

      <section className="admin-card">
        <header>
          <h2>IPs bloqueados</h2>
          <span>{filtrados.length} de {bloqueios.length}</span>
        </header>
        {filtrados.length === 0 ? (
          <p className="admin-vazio">
            {busca ? 'Nenhum bloqueio encontrado para a busca.' : 'Nenhum IP bloqueado.'}
          </p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>IP</th>
                <th>Hash</th>
                <th>Motivo</th>
                <th>Criado em</th>
                <th>Expira</th>
                <th>Por</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((bloqueio) => (
                <tr key={bloqueio.ipHash}>
                  <td><code>{bloqueio.ipMascara}</code></td>
                  <td><code>{bloqueio.ipHash.slice(0, 12)}…</code></td>
                  <td>{bloqueio.motivo}</td>
                  <td>{bloqueio.criadoEmLabel}</td>
                  <td>{bloqueio.expiraLabel}</td>
                  <td>{bloqueio.criadoPor}</td>
                  <td>
                    <form action={desbloquearIp}>
                      <input type="hidden" name="ipHash" value={bloqueio.ipHash} />
                      <button type="submit" className="admin-btn admin-btn-perigo">Desbloquear</button>
                    </form>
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

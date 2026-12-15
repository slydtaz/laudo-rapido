'use client'

import { useState, type ReactNode } from 'react'

import AdminLock from '@/components/AdminLock'

export type AbaAdmin = { id: string; rotulo: string }

type Props = {
  abas: readonly AbaAdmin[]
  inicial: string
  marca: ReactNode
  rodape: ReactNode
  topo: ReactNode
  paineis: Record<string, ReactNode>
}

/**
 * Shell do painel: as abas são trocadas no cliente, sem nova requisição ao
 * servidor. Os painéis já chegam renderizados e só alternam a visibilidade.
 */
export default function AdminShell({ abas, inicial, marca, rodape, topo, paineis }: Props) {
  const [ativa, setAtiva] = useState(() =>
    abas.some((aba) => aba.id === inicial) ? inicial : (abas[0]?.id ?? 'visao'),
  )

  function trocar(id: string) {
    if (id === ativa) return
    setAtiva(id)
    try {
      const url = new URL(window.location.href)
      url.searchParams.set('aba', id)
      for (const chave of ['ok', 'erro', 'q', 'tipo', 'categoria', 'severidade']) {
        url.searchParams.delete(chave)
      }
      window.history.replaceState(window.history.state, '', url)
    } catch {
      // URL inválida não impede a troca visual da aba.
    }
  }

  return (
    <main className="admin-shell">
      <AdminLock />
      <aside className="admin-rail">
        <div className="admin-brand">
          <span className="admin-brand-mark">{marca}</span>
          <span>
            <strong>LaudoRápido</strong>
            <small>Administração</small>
          </span>
        </div>
        <nav className="admin-rail-nav" aria-label="Painel admin">
          {abas.map((item) => (
            <button
              key={item.id}
              type="button"
              className={ativa === item.id ? 'is-active' : undefined}
              aria-current={ativa === item.id ? 'page' : undefined}
              onClick={() => trocar(item.id)}
            >
              {item.rotulo}
            </button>
          ))}
        </nav>
        <div className="admin-rail-foot">{rodape}</div>
      </aside>
      <section className="admin-main">
        {topo}
        {abas.map((item) => (
          <div key={item.id} className="admin-painel" hidden={ativa !== item.id}>
            {paineis[item.id]}
          </div>
        ))}
      </section>
    </main>
  )
}

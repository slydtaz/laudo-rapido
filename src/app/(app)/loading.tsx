import Skeleton from '@/components/Skeleton'

export default function LoadingApp() {
  return (
    <main className="app-route-skeleton" role="status" aria-busy="true" aria-label="Carregando página">
      <header className="app-route-skeleton-header">
        <Skeleton linhas={2} bloco={false} />
      </header>
      <div className="app-route-skeleton-grid">
        <section className="app-route-skeleton-card"><Skeleton linhas={2} bloco={false} /></section>
        <section className="app-route-skeleton-card"><Skeleton linhas={2} bloco={false} /></section>
      </div>
      <section className="app-route-skeleton-card"><Skeleton linhas={4} bloco={false} /></section>
    </main>
  )
}

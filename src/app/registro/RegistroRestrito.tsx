import Link from 'next/link'

import Icon from '@/components/Icon'

export default function RegistroRestrito() {
  return (
    <main className="auth-page auth-page-recovery">
      <section className="auth-brand-panel auth-brand-panel-muted hidden flex-col justify-center gap-4 rounded-2xl p-10 lg:flex">
        <p className="eyebrow">LaudoRápido</p>
        <p className="font-display text-3xl leading-tight tracking-tight">Acesso por convite</p>
        <p className="max-w-md text-sm leading-relaxed text-muted">Estamos preparando a abertura do cadastro com espaços de trabalho e permissões verificadas.</p>
      </section>
      <section className="card reveal auth-card p-6 sm:p-8">
        <span className="product-card-icon"><Icon name="lock-keyhole" size={20} /></span>
        <h1>Cadastro por convite</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">A criação pública de contas ainda está fechada. Durante o acesso antecipado, uma pessoa já autorizada precisa iniciar o cadastro de novos membros.</p>
        <div className="auth-access-note">Isso evita criar contas sem vínculo de empresa, responsável ou permissões definidas. Não tente contornar essa etapa com outro endereço.</div>
        <Link href="/login" className="btn btn-primary mt-6 w-full">Voltar ao login</Link>
      </section>
    </main>
  )
}

import Link from 'next/link'
import { headers } from 'next/headers'

import { lerSessao } from '@/lib/auth/session'
import { convitePorToken } from '@/lib/organizacao/convites'

import ConviteAceite from './ConviteAceite'

export default async function PaginaConvite({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const convite = await convitePorToken(token)

  if (!convite) {
    return (
      <main className="convite-page">
        <section className="convite-card">
          <p className="product-eyebrow">Convite</p>
          <h1>Convite não encontrado</h1>
          <p className="convite-texto">
            O link pode ter expirado, sido revogado ou estar incompleto. Peça um novo convite ao
            responsável pela organização.
          </p>
          <Link href="/login" className="product-button">
            Voltar ao login
          </Link>
        </section>
      </main>
    )
  }

  const cabecalhos = await headers()
  const cookie = cabecalhos.get('cookie')
  const sessao = cookie
    ? await lerSessao(new Request('http://localhost/convite', { headers: { cookie } }))
    : null

  return (
    <main className="convite-page">
      <section className="convite-card">
        <header className="convite-cabecalho">
          <p className="product-eyebrow">Convite para organização</p>
          <h1>{convite.empresaNome}</h1>
          <p className="convite-texto">
            Você foi convidado para participar com o papel de{' '}
            <strong>{convite.papel}</strong>.
            {convite.emailMascarado ? ` O convite é para ${convite.emailMascarado}.` : ''}
          </p>
        </header>

        <ConviteAceite token={token} convite={convite} autenticado={Boolean(sessao)} />

        <p className="convite-nota">
          Aceitar o convite cria seu vínculo com a organização. O acesso a cada laudo continua
          dependendo de autoria, pasta e concessões explícitas.
        </p>
      </section>
    </main>
  )
}

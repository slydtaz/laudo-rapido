import Link from 'next/link'
import { headers } from 'next/headers'

import { lerSessao } from '@/lib/auth/session'

import AceiteCodigo from './AceiteCodigo'

export default async function PaginaConviteCodigo() {
  const cabecalhos = await headers()
  const cookie = cabecalhos.get('cookie')
  const sessao = cookie
    ? await lerSessao(new Request('http://localhost/convite/codigo', { headers: { cookie } }))
    : null

  return (
    <main className="convite-page">
      <section className="convite-card">
        <header className="convite-cabecalho">
          <p className="product-eyebrow">Convite por código</p>
          <h1>Entrar com código</h1>
          <p className="convite-texto">
            Digite o código de 6 caracteres que o responsável pela organização enviou. O código
            não concede acesso sozinho: ele cria o vínculo depois que você entra na sua conta.
          </p>
        </header>

        <AceiteCodigo autenticado={Boolean(sessao)} />

        <p className="convite-nota">
          Aceitar o convite cria seu vínculo com a organização. O acesso a cada laudo continua
          dependendo de autoria, pasta e concessões explícitas.
        </p>
      </section>
    </main>
  )
}

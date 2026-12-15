import { eq } from 'drizzle-orm'
import Link from 'next/link'

import ImportarModelo from '@/components/ImportarModelo'
import { db } from '@/lib/db/client'
import { modelosVisita } from '@/lib/db/schema'
import { normalizarCamposModelo } from '@/lib/modelos/tipos'

export const dynamic = 'force-dynamic'

export default async function PaginaModeloCompartilhado({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const [modelo] = await db
    .select({
      nome: modelosVisita.nome,
      descricao: modelosVisita.descricao,
      categoria: modelosVisita.categoria,
      campos: modelosVisita.campos,
    })
    .from(modelosVisita)
    .where(eq(modelosVisita.tokenCompartilhamento, token))
    .limit(1)

  if (!modelo) {
    return (
      <main className="state-page">
        <section className="state-card">
          <p className="eyebrow">Modelo compartilhado</p>
          <h1 className="state-title">Link de modelo inválido</h1>
          <p className="state-description">
            O link pode ter sido revogado ou estar incompleto. Peça um novo link a quem compartilhou,
            ou crie seu próprio modelo na sua conta.
          </p>
          <div className="dev-actions">
            <Link href="/registro" className="product-button product-button-primary">
              Criar conta grátis
            </Link>
            <Link href="/login" className="product-button">
              Entrar
            </Link>
          </div>
        </section>
      </main>
    )
  }

  const campos = normalizarCamposModelo(modelo.campos)
  const totalCampos = campos.filter((campo) => campo.tipo !== 'secao').length

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Modelo compartilhado</p>
          <h1>{modelo.nome}</h1>
          <p>
            {modelo.descricao?.trim() || `${totalCampos} campo(s) de laudo.`} Salve uma cópia na sua
            conta para usar, editar ou compartilhar com a sua equipe.
          </p>
          <p className="product-help">
            Categoria: {modelo.categoria?.trim() || 'Personalizado'} · {totalCampos} campo(s)
          </p>
        </div>
        <div className="product-actions">
          <Link href="/" className="product-button">Início</Link>
        </div>
      </header>

      <section className="product-card">
        <h2>Estrutura do modelo</h2>
        {campos.length === 0 ? (
          <p className="product-help">Este modelo ainda não tem campos configurados.</p>
        ) : (
          <div className="product-reader-section">
            {campos.map((campo) =>
              campo.tipo === 'secao' ? (
                <h3 key={`secao-${campo.id}`} style={{ marginTop: 16 }}>
                  {campo.rotulo}
                </h3>
              ) : (
                <div className="product-preview-field" key={`campo-${campo.id}`}>
                  <strong>
                    {campo.rotulo}
                    {campo.obrigatorio ? ' *' : ''}
                  </strong>
                  <span>
                    {campo.tipo}
                    {campo.tipo === 'Seleção' && campo.opcoes?.length
                      ? `: ${campo.opcoes.join(', ')}`
                      : ''}
                  </span>
                </div>
              ),
            )}
          </div>
        )}
      </section>

      <div style={{ marginTop: 16 }}>
        <ImportarModelo token={token} />
      </div>
    </main>
  )
}

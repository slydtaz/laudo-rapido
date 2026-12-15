import { cookies } from 'next/headers'

import DocumentosLegais from './DocumentosLegais'

/**
 * Página pública dos documentos legais. O cabeçalho mostra os atalhos do app
 * apenas para quem já tem sessão; visitantes veem só o caminho de entrada.
 */
export default async function DocumentosLegaisPage() {
  const jar = await cookies()
  return <DocumentosLegais logado={jar.has('sessao')} />
}

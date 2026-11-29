import { notFound } from 'next/navigation'

import EntregaPublica from '@/components/EntregaPublica'
import { gerarPdf } from '@/lib/pdf/laudo'
import { prepararMidiaPdf } from '@/lib/pdf/preparar-midia'
import { buscarVisitaPublica } from '@/lib/visita/publico'

/**
 * A rota usa o token opaco como credencial. As imagens são lidas do bucket
 * privado no servidor e incorporadas no PDF, sem expor URLs do storage.
 */
export default async function PaginaEntrega({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const visita = await buscarVisitaPublica(token)
  if (!visita) {
    notFound()
  }

  const laudo = await prepararMidiaPdf({
    ...visita,
    nomePrestador: visita.nomePrestador ?? undefined,
  })
  const bytes = await gerarPdf(laudo)
  const pdf = `data:application/pdf;base64,${Buffer.from(bytes).toString('base64')}`
  const nomeArquivo = `laudo-${visita.token ?? visita.id}.pdf`
  const cliente = String(visita.dados.cliente ?? '')

  return <EntregaPublica cliente={cliente} pdf={pdf} nomeArquivo={nomeArquivo} />
}

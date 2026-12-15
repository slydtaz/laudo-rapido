import LaudoDetalhe from '@/components/LaudoDetalhe'

export default async function LerLaudoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <LaudoDetalhe id={id} />
}

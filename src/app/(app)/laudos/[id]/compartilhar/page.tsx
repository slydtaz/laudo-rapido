import LaudoCompartilhar from '@/components/LaudoCompartilhar'

export default async function CompartilharLaudoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <LaudoCompartilhar visitaId={id} />
}

import ModeloEditor from '@/components/ModeloEditor'

export default async function EditarModeloPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ModeloEditor modeloId={id} />
}

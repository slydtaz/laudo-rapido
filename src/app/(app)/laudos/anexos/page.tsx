import LaudoAnexos from '@/components/LaudoAnexos'

export default async function AnexosLaudoPage({
  searchParams,
}: {
  searchParams: Promise<{ visita?: string | string[] }>
}) {
  const params = await searchParams
  const visita = Array.isArray(params.visita) ? params.visita[0] : params.visita
  return <LaudoAnexos visitaId={typeof visita === 'string' && visita.trim() ? visita.trim() : null} />
}

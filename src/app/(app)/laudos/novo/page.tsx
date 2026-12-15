import { redirect } from 'next/navigation'

/** A criação real de laudos acontece no fluxo de nova visita. */
export default function NovoLaudoPage() {
  redirect('/visitas/nova')
}

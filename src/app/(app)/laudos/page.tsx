import { redirect } from 'next/navigation'

/** A lista real de laudos é a página de visitas, com busca, pastas e ações. */
export default function LaudosPage() {
  redirect('/visitas')
}

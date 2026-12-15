import { notFound } from 'next/navigation'

/** Qualquer subrota desconhecida do admin é 404, sem revelar a entrada. */
export default function AdminFallback() {
  notFound()
}

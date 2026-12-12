import { listarLinksDemo } from '@/lib/auth/email'

/** Caixa de entrada do modo demo. Nunca existe em produção. */
export function GET(req: Request) {
  if (process.env.NODE_ENV === 'production') {
    return new Response(null, { status: 404 })
  }

  const email = new URL(req.url).searchParams.get('email')?.trim()
  return Response.json({ links: listarLinksDemo(email || undefined) })
}

import { despacharPendentes } from '@/lib/email/despachar'

/**
 * Consumidor do outbox para Vercel Cron. Protegido por CRON_SECRET; sem a
 * variável, produção falha fechada e o ambiente local pode testar manualmente.
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET
  if (segredo) {
    if (req.headers.get('authorization') !== `Bearer ${segredo}`) {
      return Response.json({ erro: 'Não autorizado.' }, { status: 401 })
    }
  } else if (process.env.NODE_ENV === 'production') {
    return Response.json(
      { erro: 'CRON_SECRET não configurado.' },
      { status: 503 },
    )
  }

  const resultado = await despacharPendentes(10)
  return Response.json(resultado)
}

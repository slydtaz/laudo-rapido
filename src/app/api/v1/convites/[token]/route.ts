import { convitePorToken } from '@/lib/organizacao/convites'

export async function GET(
  _req: Request,
  contexto: { params: Promise<{ token: string }> },
) {
  const { token } = await contexto.params
  const convite = await convitePorToken(token)
  if (!convite) {
    return Response.json({ erro: 'Convite não encontrado.' }, { status: 404 })
  }
  return Response.json(
    { convite },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}

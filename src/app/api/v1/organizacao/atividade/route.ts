import { acessoOuErro } from '@/lib/auth/acesso'
import { listarEventos } from '@/lib/organizacao/eventos'

export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const url = new URL(req.url)
  const limite = Number(url.searchParams.get('limite') ?? 100)
  const eventos = await listarEventos(
    resultado.acesso.empresaId,
    Number.isFinite(limite) ? limite : 100,
  )
  return Response.json({ eventos })
}

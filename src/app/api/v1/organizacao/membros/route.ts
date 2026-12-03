import { acessoOuErro } from '@/lib/auth/acesso'
import { listarMembros } from '@/lib/organizacao/service'

export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const membros = await listarMembros(resultado.acesso.empresaId)
  return Response.json({ membros })
}

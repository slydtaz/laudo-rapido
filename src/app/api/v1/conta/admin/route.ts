import { acessoOuErro } from '@/lib/auth/acesso'
import { usuarioElegivelAdmin } from '@/lib/admin/elegibilidade'

/** Só informa se o card de admin deve aparecer. Não autentica o painel. */
export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const admin = await usuarioElegivelAdmin(
    resultado.acesso.usuarioId,
    resultado.acesso.email,
  )
  return Response.json(
    { admin },
    { headers: { 'cache-control': 'no-store' } },
  )
}

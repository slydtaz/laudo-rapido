import { acessoOuErro } from '@/lib/auth/acesso'
import { cancelarAssinaturaPlano, ErroBilling, respostaErroBilling } from '@/lib/billing/servico'
import { papelDoUsuario } from '@/lib/organizacao/service'

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const papel = await papelDoUsuario(acesso.usuarioId, acesso.empresaId)
  if (!papel || (papel !== 'proprietario' && papel !== 'admin')) {
    return Response.json(
      { erro: 'Somente proprietários e administradores podem cancelar a assinatura.' },
      { status: 403 },
    )
  }

  try {
    await cancelarAssinaturaPlano(acesso.empresaId)
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (erro) {
    if (erro instanceof ErroBilling) return respostaErroBilling(erro)
    throw erro
  }
}

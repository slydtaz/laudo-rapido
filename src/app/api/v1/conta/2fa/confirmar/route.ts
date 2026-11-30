import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { extrairTokenCookie } from '@/lib/auth/session'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'
import { confirmarConfiguracao2FA } from '@/lib/auth/two-factor'
import { enviarAvisoSeguranca } from '@/lib/auth/email'

const esquema = z.object({ codigo: z.string().regex(/^\d{6}$/) }).strict()

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const [limite, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ipDaRequisicao(req), `2fa-${resultado.acesso.usuarioId}`)),
    registrarTentativa(chaveTentativaConta(resultado.acesso.usuarioId, '2fa-confirmar')),
  ])
  if (limite.bloqueado || limiteConta.bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  let corpo: unknown
  try { corpo = await req.json() } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = esquema.safeParse(corpo)
  if (!dados.success) return Response.json({ erro: 'Informe o código de seis dígitos do autenticador.' }, { status: 400 })

  try {
    const confirmacao = await confirmarConfiguracao2FA(resultado.acesso.usuarioId, dados.data.codigo, extrairTokenCookie(req))
    if (!confirmacao.ok) return Response.json({ erro: confirmacao.erro }, { status: 400 })
    await enviarAvisoSeguranca(resultado.acesso.email, 'autenticador_ativado')
    return Response.json({ ok: true, codigosRecuperacao: confirmacao.codigosRecuperacao })
  } catch {
    return Response.json({ erro: 'Não foi possível confirmar o autenticador. Verifique a configuração do servidor.' }, { status: 503 })
  }
}

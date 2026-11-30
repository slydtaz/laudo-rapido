import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'
import { verificarSenha } from '@/lib/auth/password'
import { db } from '@/lib/db/client'
import { usuarios } from '@/lib/db/schema'
import { extrairTokenCookie } from '@/lib/auth/session'
import { desativar2FA } from '@/lib/auth/two-factor'
import { enviarAvisoSeguranca } from '@/lib/auth/email'

const esquema = z.object({
  senhaAtual: z.string().max(128).optional(),
  codigo: z.string().trim().min(6).max(29),
}).strict()

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const [limite, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ipDaRequisicao(req), `2fa-${resultado.acesso.usuarioId}`)),
    registrarTentativa(chaveTentativaConta(resultado.acesso.usuarioId, '2fa-desativar')),
  ])
  if (limite.bloqueado || limiteConta.bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  let corpo: unknown
  try { corpo = await req.json() } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = esquema.safeParse(corpo)
  if (!dados.success) return Response.json({ erro: 'Dados inválidos.' }, { status: 400 })

  const [usuario] = await db.select({ senhaHash: usuarios.senhaHash })
    .from(usuarios).where(eq(usuarios.id, resultado.acesso.usuarioId)).limit(1)
  if (!usuario) return Response.json({ erro: 'Conta não encontrada.' }, { status: 404 })
  if (usuario.senhaHash && (!dados.data.senhaAtual || !(await verificarSenha(dados.data.senhaAtual, usuario.senhaHash)))) {
    return Response.json({ erro: 'Senha atual incorreta.' }, { status: 401 })
  }

  const ok = await desativar2FA(resultado.acesso.usuarioId, dados.data.codigo, extrairTokenCookie(req))
  if (!ok) return Response.json({ erro: 'Código inválido ou autenticação em duas etapas não está ativa.' }, { status: 401 })
  await enviarAvisoSeguranca(resultado.acesso.email, 'autenticador_desativado')
  return Response.json({ ok: true })
}

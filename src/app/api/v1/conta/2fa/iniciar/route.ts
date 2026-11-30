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
import { eq } from 'drizzle-orm'
import { iniciarConfiguracao2FA } from '@/lib/auth/two-factor'

const esquema = z.object({ senhaAtual: z.string().min(1).max(128) }).strict()

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const [limite, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ipDaRequisicao(req), `2fa-${resultado.acesso.usuarioId}`)),
    registrarTentativa(chaveTentativaConta(resultado.acesso.usuarioId, '2fa-iniciar')),
  ])
  if (limite.bloqueado || limiteConta.bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  let corpo: unknown
  try { corpo = await req.json() } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = esquema.safeParse(corpo)
  if (!dados.success) return Response.json({ erro: 'Informe sua senha atual para iniciar a configuração.' }, { status: 400 })

  const [usuario] = await db
    .select({ email: usuarios.email, senhaHash: usuarios.senhaHash })
    .from(usuarios)
    .where(eq(usuarios.id, resultado.acesso.usuarioId))
    .limit(1)

  if (!usuario?.senhaHash || !(await verificarSenha(dados.data.senhaAtual, usuario.senhaHash))) {
    return Response.json({ erro: 'Senha atual incorreta. Contas Google precisam definir uma senha antes de ativar o autenticador.' }, { status: 403 })
  }

  try {
    const configuracao = await iniciarConfiguracao2FA(resultado.acesso.usuarioId, usuario.email)
    if (!configuracao.ok) return Response.json({ erro: configuracao.erro }, { status: 409 })
    return Response.json({ ok: true, segredo: configuracao.segredo, uri: configuracao.uri })
  } catch {
    return Response.json({ erro: 'Autenticador indisponível. A chave de criptografia do servidor precisa estar configurada.' }, { status: 503 })
  }
}

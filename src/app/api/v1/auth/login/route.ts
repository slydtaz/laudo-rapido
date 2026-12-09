import { timingSafeEqual } from 'node:crypto'

import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { emailPermitido } from '@/lib/auth/allowlist'
import { definirCookieSessao } from '@/lib/auth/cookie'
import { hashSenha, verificarSenha } from '@/lib/auth/password'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'
import { criarSessao } from '@/lib/auth/session'
import { db } from '@/lib/db/client'
import { empresas, usuarios } from '@/lib/db/schema'

/**
 * Provisiona uma conta de revisão isolada. Só existe quando Vercel declara
 * PREVIEW, o commit pertence à branch exata e as três variáveis dedicadas
 * foram configuradas para essa branch. Nunca é ativado em produção ou local.
 */
async function prepararContaPreview(email: string, senha: string): Promise<void> {
  const emailPreview = process.env.PREVIEW_LOGIN_EMAIL?.trim().toLowerCase()
  const senhaPreview = process.env.PREVIEW_LOGIN_PASSWORD
  const habilitado =
    process.env.VERCEL_ENV === 'preview' &&
    process.env.VERCEL_GIT_COMMIT_REF === 'design/doop-continuity' &&
    process.env.PREVIEW_LOGIN_ENABLED === 'true'

  if (
    !habilitado ||
    !emailPreview ||
    !senhaPreview ||
    email !== emailPreview ||
    !emailPermitido(email)
  ) {
    return
  }

  const senhaBytes = Buffer.from(senha)
  const previewBytes = Buffer.from(senhaPreview)
  if (
    senhaBytes.length !== previewBytes.length ||
    !timingSafeEqual(senhaBytes, previewBytes)
  ) {
    return
  }

  const senhaHash = await hashSenha(senhaPreview)
  await db.transaction(async (tx) => {
    const [existente] = await tx
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(eq(usuarios.email, emailPreview))
      .limit(1)

    // Nunca sobrescreve uma conta existente: o provisionamento de preview só
    // cria a conta dedicada quando ela ainda não existe.
    if (existente) {
      return
    }

    const [empresa] = await tx
      .insert(empresas)
      .values({ nome: 'LaudoRápido Preview' })
      .returning({ id: empresas.id })

    await tx.insert(usuarios).values({
      empresaId: empresa.id,
      email: emailPreview,
      nome: 'Técnico de Preview',
      senhaHash,
      emailVerificadoEm: new Date(),
    })
  })
}

const esquemaLogin = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  senha: z.string().min(1).max(128),
}).strict()

let hashDummy: Promise<string> | null = null

function hashDeComparacao(): Promise<string> {
  hashDummy ??= hashSenha('laudo-rapido-timing-dummy-2026')
  return hashDummy
}

export async function POST(req: Request) {
  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = esquemaLogin.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'E-mail ou senha inválidos.' }, { status: 400 })
  }

  // O limite por conta continua valendo mesmo que o solicitante alterne IPs.
  const ip = ipDaRequisicao(req)
  const [limiteIpConta, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ip, dados.data.email)),
    registrarTentativa(chaveTentativaConta(dados.data.email, 'login')),
  ])
  if (limiteIpConta.bloqueado || limiteConta.bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  // Se os dados coincidirem com o segredo exclusivo da branch, cria/atualiza
  // apenas a conta de preview antes da verificação normal da senha.
  await prepararContaPreview(dados.data.email, dados.data.senha)

  const [usuario] = await db
    .select()
    .from(usuarios)
    .where(eq(usuarios.email, dados.data.email))
    .limit(1)

  if (!usuario?.senhaHash) {
    // Mesmo sem conta, paga o custo do Argon2 para não revelar existência
    // de e-mail por diferença de tempo.
    await verificarSenha(dados.data.senha, await hashDeComparacao())
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 })
  }
  if (!(await verificarSenha(dados.data.senha, usuario.senhaHash))) {
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 })
  }

  // O endereço precisa ser confirmado antes de emitir qualquer sessão.
  // A resposta é a mesma de senha incorreta para não revelar o estado da conta.
  if (!usuario.emailVerificadoEm) {
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 })
  }

  const token = await criarSessao(usuario.id, usuario.empresaId)
  const resposta = Response.json({ ok: true })
  resposta.headers.append('Set-Cookie', definirCookieSessao(token))
  return resposta
}

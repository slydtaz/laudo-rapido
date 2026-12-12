import { z } from 'zod'

import { redefinirSenha, redefinirSenhaPorCodigo } from '@/lib/auth/conta'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'

const senha = z.string().min(8).max(128)
const esquema = z.union([
  z
    .object({
      token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      senha,
    })
    .strict(),
  z
    .object({
      email: z.email(),
      codigo: z.string().regex(/^\d{6}$/),
      senha,
    })
    .strict(),
])

export async function POST(req: Request) {
  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ ok: false, erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = esquema.safeParse(corpo)
  if (!dados.success) {
    return Response.json(
      { ok: false, erro: 'Informe um link ou código válido e uma senha de pelo menos 8 caracteres.' },
      { status: 400 },
    )
  }

  // O limite é por IP; para código, também por conta. Isso impede que tokens
  // ou códigos inválidos consumam CPU em tentativas ilimitadas.
  const ip = ipDaRequisicao(req)
  const limites = await Promise.all([
    registrarTentativa(chaveTentativa(ip, 'redefinicao-senha')),
    ...('codigo' in dados.data
      ? [registrarTentativa(chaveTentativaConta(dados.data.email, 'redefinicao-codigo'))]
      : []),
  ])
  if (limites.some((limite) => limite.bloqueado)) {
    return Response.json({ ok: false, erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  const resultado =
    'token' in dados.data
      ? await redefinirSenha(dados.data.token, dados.data.senha)
      : await redefinirSenhaPorCodigo(dados.data.email, dados.data.codigo, dados.data.senha)

  if (!resultado.ok) {
    return Response.json({ ok: false, erro: resultado.erro }, { status: 400 })
  }
  return Response.json({ ok: true })
}

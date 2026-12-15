import { z } from 'zod'

import { criarContaComSenha } from '@/lib/auth/conta'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'

const esquemaRegistro = z.object({
  nome: z.string().trim().min(1),
  empresa: z.string().trim().min(1),
  email: z.email(),
  senha: z.string().min(8).max(128),
})

export async function POST(req: Request) {
  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ ok: false, erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = esquemaRegistro.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ ok: false, erro: 'Dados de cadastro inválidos.' }, { status: 400 })
  }

  const ip = ipDaRequisicao(req)
  const [limiteIp, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ip, 'registro')),
    registrarTentativa(chaveTentativaConta(dados.data.email, 'registro')),
  ])
  if (limiteIp.bloqueado || limiteConta.bloqueado) {
    return Response.json({ ok: false, erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  const conta = await criarContaComSenha(dados.data)
  if (!conta.ok) {
    return Response.json({ ok: false, erro: conta.erro }, { status: 400 })
  }

  const demo = conta.envio.modo === 'demo' ? conta.envio : null
  return Response.json(
    {
      ok: true,
      mensagem: 'Verifique seu e-mail para ativar a conta.',
      ...(demo ? { link: demo.link, token: demo.token, codigo: demo.codigo } : {}),
    },
    { status: 201 },
  )
}

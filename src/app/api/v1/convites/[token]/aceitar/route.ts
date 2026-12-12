import { z } from 'zod'

import { acessoOuErro, origemDeMutacaoNaoConfiavel } from '@/lib/auth/acesso'
import { definirCookieSessao } from '@/lib/auth/cookie'
import { criarSessao, lerSessao } from '@/lib/auth/session'
import {
  aceitarConvite,
  aceitarConviteCriandoConta,
  ConviteEmailDivergente,
  ConviteInvalido,
  ConviteRequerLogin,
} from '@/lib/organizacao/convites'

const aceiteSchema = z
  .object({
    nome: z.string().trim().min(1).max(120).optional(),
    senha: z.string().min(8).max(200).optional(),
  })
  .strict()

export async function POST(
  req: Request,
  contexto: { params: Promise<{ token: string }> },
) {
  if (origemDeMutacaoNaoConfiavel(req)) {
    return Response.json({ erro: 'Origem não permitida.' }, { status: 403 })
  }

  const { token } = await contexto.params

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    corpo = {}
  }
  const dados = aceiteSchema.safeParse(corpo ?? {})
  if (!dados.success) {
    return Response.json({ erro: 'Dados de aceite inválidos.' }, { status: 400 })
  }

  try {
    const sessao = await lerSessao(req)
    if (sessao) {
      const resultado = await acessoOuErro(req)
      if ('resposta' in resultado) return resultado.resposta
      const aceite = await aceitarConvite(token, resultado.acesso.usuarioId)
      return Response.json({ ok: true, ...aceite, sessaoCriada: false })
    }

    if (!dados.data.nome || !dados.data.senha) {
      return Response.json(
        {
          erro: 'Informe nome e senha para criar a conta e aceitar o convite.',
          precisaConta: true,
        },
        { status: 400 },
      )
    }

    const aceite = await aceitarConviteCriandoConta(token, {
      nome: dados.data.nome,
      senha: dados.data.senha,
    })
    const sessaoToken = await criarSessao(aceite.usuarioId, aceite.empresaId)
    const resposta = Response.json({
      ok: true,
      empresaId: aceite.empresaId,
      papel: aceite.papel,
      sessaoCriada: true,
    })
    resposta.headers.append('Set-Cookie', definirCookieSessao(sessaoToken))
    return resposta
  } catch (erro) {
    if (erro instanceof ConviteRequerLogin) {
      return Response.json(
        { erro: erro.message, precisaLogin: true },
        { status: 401 },
      )
    }
    if (erro instanceof ConviteEmailDivergente) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof ConviteInvalido) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    throw erro
  }
}

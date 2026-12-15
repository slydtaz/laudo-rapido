import { NextResponse } from 'next/server'
import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { COOKIE_SESSAO } from '@/lib/auth/session'
import {
  excluirOrganizacao,
  OrganizacaoInvalida,
  OrganizacaoNaoEncontrada,
  OrganizacaoSemPermissao,
} from '@/lib/organizacao/organizacoes'

const esquema = z.object({
  confirmarNome: z.string().trim().min(1).max(120),
})

/** Exclui a organização atual; exige o nome exato confirmado pelo proprietário. */
export async function DELETE(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params
  if (id !== resultado.acesso.empresaId) {
    return Response.json(
      { erro: 'Troque para a organização que deseja excluir antes de continuar.' },
      { status: 400 },
    )
  }

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = esquema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Informe o nome da organização para confirmar.' }, { status: 400 })
  }

  try {
    const resultadoExclusao = await excluirOrganizacao(
      resultado.acesso.usuarioId,
      id,
      dados.data.confirmarNome,
    )
    const resposta = NextResponse.json({ ok: true, ...resultadoExclusao })
    if (resultadoExclusao.contaEncerrada) {
      resposta.cookies.set(COOKIE_SESSAO, '', { path: '/', maxAge: 0 })
    }
    return resposta
  } catch (erro) {
    if (erro instanceof OrganizacaoSemPermissao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof OrganizacaoNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof OrganizacaoInvalida) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    throw erro
  }
}

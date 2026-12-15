import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { ipAdmin } from '@/lib/admin/ip'
import { registrarEventoAdmin } from '@/lib/admin/store'
import { acessoOuErro } from '@/lib/auth/acesso'
import { lerPerfil } from '@/lib/auth/conta'
import { verificarSenha } from '@/lib/auth/password'
import { COOKIE_SESSAO } from '@/lib/auth/session'
import { db } from '@/lib/db/client'
import { membrosOrganizacao, sessoes, usuarios } from '@/lib/db/schema'
import { listarOrganizacoes } from '@/lib/organizacao/organizacoes'
import { enviarRelatoPorEmail } from '@/lib/relatos/email'
import { atualizarEmailRelato, criarRelato } from '@/lib/relatos/store'
import { listarVisitasComAcesso } from '@/lib/visita/acesso'

const pedidoSchema = z.object({
  confirmar: z.string().max(20),
  senha: z.string().max(200).optional(),
  emailConfirmacao: z.string().max(254).optional(),
})

type OrganizacaoResumo = {
  id: string
  nome: string
  papel: string
  membrosAtivos: number
  proprietariosAtivos: number
  bloqueiaExclusao: boolean
  motivo: string | null
}

async function montarResumo(acesso: { usuarioId: string; empresaId: string; email: string }) {
  const perfil = await lerPerfil(acesso.usuarioId, acesso.empresaId)
  if (!perfil) return null

  const [organizacoes, visitasAcessiveis, membros] = await Promise.all([
    listarOrganizacoes(acesso.usuarioId, acesso.empresaId),
    listarVisitasComAcesso(acesso.empresaId, acesso.usuarioId),
    db
      .select({
        empresaId: membrosOrganizacao.empresaId,
        papel: membrosOrganizacao.papel,
        statusMembro: membrosOrganizacao.statusMembro,
      })
      .from(membrosOrganizacao)
      .where(eq(membrosOrganizacao.statusMembro, 'ativo')),
  ])

  const resumos: OrganizacaoResumo[] = organizacoes.map((organizacao) => {
    const daOrg = membros.filter((membro) => membro.empresaId === organizacao.id)
    const membrosAtivos = daOrg.length
    const proprietariosAtivos = daOrg.filter((membro) => membro.papel === 'proprietario').length
    const bloqueiaExclusao =
      organizacao.papel === 'proprietario' &&
      proprietariosAtivos <= 1 &&
      membrosAtivos > 1
    return {
      id: organizacao.id,
      nome: organizacao.nome,
      papel: organizacao.papel,
      membrosAtivos,
      proprietariosAtivos,
      bloqueiaExclusao,
      motivo: bloqueiaExclusao
        ? 'Você é o único proprietário e existem outros membros ativos. Transfira a propriedade ou remova os membros antes de excluir a conta.'
        : null,
    }
  })

  return {
    conta: {
      nome: perfil.nome,
      email: perfil.email,
      provedor: perfil.provedor,
      emailVerificado: perfil.verificado,
      criadoEm: perfil.criadoEm,
      temSenha: perfil.provedor === 'senha',
    },
    resumo: {
      laudos: visitasAcessiveis.length,
      organizacoes: resumos,
      podeExcluir: !resumos.some((org) => org.bloqueiaExclusao),
    },
  }
}

/** Resumo real do que existe na conta antes de pedir a exclusão. */
export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const resumo = await montarResumo(resultado.acesso)
  if (!resumo) return Response.json({ erro: 'Conta não encontrada.' }, { status: 404 })
  return Response.json(resumo, { headers: { 'cache-control': 'no-store' } })
}

/**
 * Registra a solicitação de exclusão: valida identidade, cria protocolo,
 * envia o pedido à administração e suspende o acesso da conta na hora.
 * A eliminação definitiva dos dados retidos é feita pela administração.
 */
export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = pedidoSchema.safeParse(corpo)
  if (!dados.success || dados.data.confirmar.trim().toUpperCase() !== 'EXCLUIR') {
    return Response.json(
      { erro: 'Digite EXCLUIR para confirmar a solicitação.' },
      { status: 400 },
    )
  }

  const resumo = await montarResumo(acesso)
  if (!resumo) return Response.json({ erro: 'Conta não encontrada.' }, { status: 404 })

  const [usuario] = await db
    .select({
      id: usuarios.id,
      email: usuarios.email,
      senhaHash: usuarios.senhaHash,
    })
    .from(usuarios)
    .where(eq(usuarios.id, acesso.usuarioId))
    .limit(1)
  if (!usuario) return Response.json({ erro: 'Conta não encontrada.' }, { status: 404 })

  if (usuario.senhaHash) {
    const senha = dados.data.senha || ''
    if (!senha) {
      return Response.json({ erro: 'Informe sua senha para confirmar.' }, { status: 400 })
    }
    const valida = await verificarSenha(senha, usuario.senhaHash).catch(() => false)
    if (!valida) {
      return Response.json({ erro: 'Senha incorreta.' }, { status: 403 })
    }
  } else {
    const emailConfirmacao = (dados.data.emailConfirmacao || '').trim().toLowerCase()
    if (emailConfirmacao !== usuario.email.toLowerCase()) {
      return Response.json(
        { erro: 'Digite o e-mail da conta para confirmar.' },
        { status: 400 },
      )
    }
  }

  if (!resumo.resumo.podeExcluir) {
    return Response.json(
      {
        erro: resumo.resumo.organizacoes.find((org) => org.bloqueiaExclusao)?.motivo ?? 'Existem vínculos que precisam ser resolvidos antes.',
        organizacoes: resumo.resumo.organizacoes.filter((org) => org.bloqueiaExclusao),
      },
      { status: 409 },
    )
  }

  const ip = ipAdmin(req)
  const userAgent = (req.headers.get('user-agent') || '').slice(0, 180)
  const descricao = [
    'Solicitação de exclusão de conta registrada pelo site.',
    '',
    `Usuário: ${acesso.usuarioId}`,
    `E-mail: ${usuario.email}`,
    `Organização ativa: ${acesso.empresaId}`,
    `Laudos acessíveis: ${resumo.resumo.laudos}`,
    `Organizações: ${resumo.resumo.organizacoes.map((org) => `${org.nome} (${org.papel}, ${org.membrosAtivos} membro(s))`).join('; ') || 'nenhuma'}`,
    '',
    'O acesso da conta foi suspenso imediatamente e as sessões foram encerradas.',
    'A administração deve concluir a eliminação/anonimização conforme retenção legal.',
  ].join('\n')

  const relato = await criarRelato({
    categoria: 'outro',
    titulo: `Exclusão de conta · ${usuario.email}`.slice(0, 120),
    descricao,
    pagina: '/conta/excluir/confirmar',
    contato: usuario.email,
    autorEmail: usuario.email,
    empresaId: acesso.empresaId,
    userAgent,
    emailStatus: 'pendente',
  })

  const envio = await enviarRelatoPorEmail(relato)
  if (envio.status !== 'pendente') {
    await atualizarEmailRelato(relato.id, envio.status, envio.erro)
  }

  await db.transaction(async (tx) => {
    await tx
      .update(usuarios)
      .set({ statusMembro: 'suspenso' })
      .where(eq(usuarios.id, acesso.usuarioId))
    await tx
      .update(membrosOrganizacao)
      .set({ statusMembro: 'suspenso' })
      .where(eq(membrosOrganizacao.usuarioId, acesso.usuarioId))
    await tx.delete(sessoes).where(eq(sessoes.usuarioId, acesso.usuarioId))
  })

  await registrarEventoAdmin({
    tipo: 'relato-recebido',
    categoria: 'relatos',
    severidade: 'alto',
    ip,
    detalhe: `Solicitação de exclusão de conta · ${usuario.email}`,
  })

  const resposta = NextResponse.json(
    { ok: true, protocolo: relato.id, emailStatus: envio.status },
    { status: 201 },
  )
  resposta.cookies.set(COOKIE_SESSAO, '', { path: '/', maxAge: 0 })
  return resposta
}

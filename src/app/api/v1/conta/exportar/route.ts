import { and, eq, inArray } from 'drizzle-orm'

import { acessoOuErro } from '@/lib/auth/acesso'
import { lerPerfil } from '@/lib/auth/conta'
import { db } from '@/lib/db/client'
import {
  assinaturas,
  comentarios,
  empresas,
  fotos,
  membrosOrganizacao,
  pastas,
  usuarios,
  visitas,
} from '@/lib/db/schema'
import { listarVisitasComAcesso } from '@/lib/visita/acesso'
import { visitaDto } from '@/lib/visita/dto'

/** Exportação dos dados da própria conta (portabilidade LGPD), sem segredos. */
export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const [perfil, conta, organizacoes, visitasAcessiveis, pastasDaEmpresa, comentariosDoAutor] =
    await Promise.all([
      lerPerfil(acesso.usuarioId, acesso.empresaId),
      db
        .select({
          id: usuarios.id,
          email: usuarios.email,
          nome: usuarios.nome,
          criadoEm: usuarios.criadoEm,
          emailVerificadoEm: usuarios.emailVerificadoEm,
        })
        .from(usuarios)
        .where(eq(usuarios.id, acesso.usuarioId))
        .limit(1),
      db
        .select({
          empresaId: membrosOrganizacao.empresaId,
          nome: empresas.nome,
          papel: membrosOrganizacao.papel,
          statusMembro: membrosOrganizacao.statusMembro,
          criadoEm: membrosOrganizacao.criadoEm,
        })
        .from(membrosOrganizacao)
        .innerJoin(empresas, eq(empresas.id, membrosOrganizacao.empresaId))
        .where(eq(membrosOrganizacao.usuarioId, acesso.usuarioId)),
      listarVisitasComAcesso(acesso.empresaId, acesso.usuarioId),
      db.select().from(pastas).where(eq(pastas.empresaId, acesso.empresaId)),
      db
        .select({
          id: comentarios.id,
          visitaId: comentarios.visitaId,
          corpo: comentarios.corpo,
          criadoEm: comentarios.criadoEm,
        })
        .from(comentarios)
        .where(
          and(
            eq(comentarios.autorId, acesso.usuarioId),
            eq(comentarios.empresaId, acesso.empresaId),
          ),
        ),
    ])

  if (!perfil) {
    return Response.json({ erro: 'Conta não encontrada.' }, { status: 404 })
  }

  const idsVisitas = visitasAcessiveis.map((visita) => visita.id)
  const [fotosDasVisitas, assinaturasDasVisitas] =
    idsVisitas.length > 0
      ? await Promise.all([
          db
            .select({
              id: fotos.id,
              visitaId: fotos.visitaId,
              capturadoEm: fotos.capturadoEm,
            })
            .from(fotos)
            .where(inArray(fotos.visitaId, idsVisitas)),
          db
            .select({
              id: assinaturas.id,
              visitaId: assinaturas.visitaId,
              criadoEm: assinaturas.criadoEm,
            })
            .from(assinaturas)
            .where(inArray(assinaturas.visitaId, idsVisitas)),
        ])
      : [[], []]

  const dados = {
    geradoEm: new Date().toISOString(),
    aviso:
      'Exportação dos dados pessoais e dos laudos acessíveis pela sua conta no LaudoRápido. Segredos, hashes de senha e tokens não são incluídos.',
    conta: {
      id: conta[0]?.id ?? acesso.usuarioId,
      nome: perfil.nome,
      email: perfil.email,
      provedor: perfil.provedor,
      emailVerificado: perfil.verificado,
      criadoEm: conta[0]?.criadoEm?.toISOString() ?? perfil.criadoEm,
    },
    organizacoes: organizacoes.map((item) => ({
      id: item.empresaId,
      nome: item.nome,
      papel: item.papel,
      statusMembro: item.statusMembro,
      criadoEm: item.criadoEm?.toISOString() ?? null,
      atual: item.empresaId === acesso.empresaId,
    })),
    pastas: pastasDaEmpresa.map((pasta) => ({
      id: pasta.id,
      nome: pasta.nome,
      parentId: pasta.parentId ?? null,
    })),
    laudos: visitasAcessiveis.map((visita) => ({
      ...visitaDto(visita),
      fotos: fotosDasVisitas
        .filter((foto) => foto.visitaId === visita.id)
        .map((foto) => ({ id: foto.id, capturadoEm: foto.capturadoEm.toISOString() })),
      assinatura: assinaturasDasVisitas.find((item) => item.visitaId === visita.id)
        ? { criadoEm: assinaturasDasVisitas.find((item) => item.visitaId === visita.id)?.criadoEm?.toISOString() ?? null }
        : null,
    })),
    comentarios: comentariosDoAutor.map((comentario) => ({
      id: comentario.id,
      visitaId: comentario.visitaId,
      corpo: comentario.corpo,
      criadoEm: comentario.criadoEm?.toISOString() ?? null,
    })),
  }

  const nomeArquivo = `laudo-rapido-dados-${perfil.email.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json`
  return new Response(JSON.stringify(dados, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="${nomeArquivo}"`,
      'cache-control': 'private, no-store',
    },
  })
}

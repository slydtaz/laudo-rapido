import { and, desc, eq, inArray } from 'drizzle-orm'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { usuarios, visitaPermissoes, visitas } from '@/lib/db/schema'

function tituloDaVisita(dados: Record<string, unknown>, token: string | null): string {
  const cliente = typeof dados.cliente === 'string' ? dados.cliente.trim() : ''
  if (cliente) return cliente
  const tipo = typeof dados.tipo === 'string' ? dados.tipo.trim() : ''
  if (tipo) return tipo
  return token ? `Laudo ${token.slice(0, 8)}` : 'Laudo'
}

/** Laudos compartilhados comigo e por mim, sempre dentro do tenant da sessão. */
export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const recebidos = await db
    .select({
      visitaId: visitas.id,
      dados: visitas.dados,
      status: visitas.status,
      token: visitas.token,
      nivel: visitaPermissoes.nivel,
      compartilhadoEm: visitaPermissoes.criadoEm,
      donoNome: usuarios.nome,
      donoEmail: usuarios.email,
    })
    .from(visitaPermissoes)
    .innerJoin(
      visitas,
      and(
        eq(visitas.id, visitaPermissoes.visitaId),
        eq(visitas.empresaId, acesso.empresaId),
      ),
    )
    .leftJoin(usuarios, eq(usuarios.id, visitas.criadoPor))
    .where(
      and(
        eq(visitaPermissoes.empresaId, acesso.empresaId),
        eq(visitaPermissoes.usuarioId, acesso.usuarioId),
      ),
    )
    .orderBy(desc(visitaPermissoes.criadoEm))

  const permissoesDadas = await db
    .select({
      visitaId: visitaPermissoes.visitaId,
      nivel: visitaPermissoes.nivel,
      criadoEm: visitaPermissoes.criadoEm,
      nome: usuarios.nome,
      email: usuarios.email,
    })
    .from(visitaPermissoes)
    .innerJoin(usuarios, eq(usuarios.id, visitaPermissoes.usuarioId))
    .where(
      and(
        eq(visitaPermissoes.empresaId, acesso.empresaId),
        eq(visitaPermissoes.criadoPor, acesso.usuarioId),
      ),
    )
    .orderBy(desc(visitaPermissoes.criadoEm))

  const idsDados = Array.from(new Set(permissoesDadas.map((item) => item.visitaId)))
  const visitasDadas =
    idsDados.length > 0
      ? await db
          .select()
          .from(visitas)
          .where(and(eq(visitas.empresaId, acesso.empresaId), inArray(visitas.id, idsDados)))
      : []

  const enviados = visitasDadas
    .map((visita) => {
      const permissoes = permissoesDadas
        .filter((item) => item.visitaId === visita.id)
        .map((item) => ({
          nome: item.nome?.trim() || item.email,
          email: item.email,
          nivel: item.nivel === 'edicao' ? 'edicao' : 'leitura',
          criadoEm: item.criadoEm?.toISOString() ?? null,
        }))
      return {
        visitaId: visita.id,
        titulo: tituloDaVisita(visita.dados, visita.token),
        tipo: typeof visita.dados.tipo === 'string' ? visita.dados.tipo : '',
        status: visita.status,
        token: visita.token,
        permissoes,
        compartilhadoEm: permissoes[0]?.criadoEm ?? null,
      }
    })
    .sort((a, b) => String(b.compartilhadoEm ?? '').localeCompare(String(a.compartilhadoEm ?? '')))

  return Response.json({
    recebidos: recebidos.map((item) => ({
      visitaId: item.visitaId,
      titulo: tituloDaVisita(item.dados, item.token),
      tipo: typeof item.dados.tipo === 'string' ? item.dados.tipo : '',
      status: item.status,
      token: item.token,
      nivel: item.nivel === 'edicao' ? 'edicao' : 'leitura',
      dono: item.donoNome?.trim() || item.donoEmail || 'Equipe',
      compartilhadoEm: item.compartilhadoEm?.toISOString() ?? null,
    })),
    enviados,
  })
}

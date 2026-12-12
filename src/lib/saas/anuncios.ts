import { and, desc, eq, gte, isNull, lte, or } from 'drizzle-orm'

import { db } from '@/lib/db/client'
import { anuncios } from '@/lib/db/schema'

import type { AnuncioPublico, PosicaoAnuncio } from './anuncios-tipos'
import { planoExibeAnuncios, type IdPlano } from './planos'

function publico(linha: {
  id: string
  titulo: string
  corpo: string
  rotulo: string | null
  ctaLabel: string
  ctaUrl: string
  imagemUrl: string | null
  formato: 'faixa' | 'card'
  posicao: 'inicio' | 'historico'
}): AnuncioPublico {
  return {
    id: linha.id,
    titulo: linha.titulo,
    corpo: linha.corpo,
    rotulo: linha.rotulo,
    ctaLabel: linha.ctaLabel,
    ctaUrl: linha.ctaUrl,
    imagemUrl: linha.imagemUrl,
    formato: linha.formato,
    posicao: linha.posicao,
  }
}

/**
 * Um anúncio ativo por posição. Tabela ausente ou erro de banco não derrubam a
 * página: o componente usa o anúncio padrão do próprio produto.
 */
export async function listarAnunciosAtivos(
  posicao: PosicaoAnuncio,
  agora = new Date(),
): Promise<AnuncioPublico[]> {
  try {
    const linhas = await db
      .select({
        id: anuncios.id,
        titulo: anuncios.titulo,
        corpo: anuncios.corpo,
        rotulo: anuncios.rotulo,
        ctaLabel: anuncios.ctaLabel,
        ctaUrl: anuncios.ctaUrl,
        imagemUrl: anuncios.imagemUrl,
        formato: anuncios.formato,
        posicao: anuncios.posicao,
      })
      .from(anuncios)
      .where(
        and(
          eq(anuncios.ativo, true),
          eq(anuncios.posicao, posicao),
          or(isNull(anuncios.inicioEm), lte(anuncios.inicioEm, agora)),
          or(isNull(anuncios.fimEm), gte(anuncios.fimEm, agora)),
        ),
      )
      .orderBy(desc(anuncios.prioridade), desc(anuncios.criadoEm))
      .limit(1)

    return linhas.map(publico)
  } catch {
    return []
  }
}

export async function anunciosDoPlano(
  plano: IdPlano,
): Promise<Partial<Record<PosicaoAnuncio, AnuncioPublico[]>>> {
  if (!planoExibeAnuncios(plano)) return {}

  const [inicio, historico] = await Promise.all([
    listarAnunciosAtivos('inicio'),
    listarAnunciosAtivos('historico'),
  ])

  return { inicio, historico }
}

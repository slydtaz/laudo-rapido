import type { Metadata } from 'next'
import { cookies } from 'next/headers'

import type { DocumentoLegalId } from '@/components/NavegacaoDocumentosLegais'

import DocumentosLegais from './DocumentosLegais'

const IDS: DocumentoLegalId[] = ['privacidade', 'termos', 'cookies']

const META: Record<DocumentoLegalId, { titulo: string; descricao: string }> = {
  privacidade: {
    titulo: 'Política de Privacidade',
    descricao:
      'Como o LaudoRápido trata dados de conta, visitas, mídias, modelos e relatos, com canais para exercer direitos previstos na LGPD.',
  },
  termos: {
    titulo: 'Termos de Uso',
    descricao:
      'Condições de uso do LaudoRápido, limites do plano Gratuito, modelos personalizados, propriedade do conteúdo e regras de contratação.',
  },
  cookies: {
    titulo: 'Política de Cookies',
    descricao:
      'Cookies e armazenamento local usados pelo LaudoRápido, incluindo sessão, painel administrativo, preferências e banco offline.',
  },
}

type Props = {
  searchParams: Promise<{ doc?: string | string[] }>
}

function docDaUrl(valor: string | string[] | undefined): DocumentoLegalId {
  const bruto = Array.isArray(valor) ? valor[0] : valor
  return (IDS as string[]).includes(bruto ?? '') ? (bruto as DocumentoLegalId) : 'privacidade'
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { doc } = await searchParams
  const id = docDaUrl(doc)
  const meta = META[id]
  const caminho = `/documentos?doc=${id}`
  return {
    title: `${meta.titulo} — LaudoRápido`,
    description: meta.descricao,
    alternates: { canonical: caminho },
    openGraph: {
      title: `${meta.titulo} — LaudoRápido`,
      description: meta.descricao,
      url: caminho,
      type: 'article',
      locale: 'pt_BR',
      siteName: 'LaudoRápido',
    },
  }
}

/**
 * Página pública dos documentos legais. O documento inicial vem de
 * `?doc=`, permitindo renderização no servidor e canonical por documento.
 */
export default async function DocumentosLegaisPage({ searchParams }: Props) {
  const { doc } = await searchParams
  const inicial = docDaUrl(doc)
  const jar = await cookies()
  return <DocumentosLegais logado={jar.has('sessao')} inicial={inicial} />
}

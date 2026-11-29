import type { Laudo } from './laudo'
import { assinaturaDataUrl, fotoDataUrl } from '../storage/client'

/**
 * Resolve referências privadas do R2 em data URLs somente no servidor antes
 * de renderizar o PDF. Referências legadas em URL são aceitas apenas quando
 * pertencem à base R2 configurada; objetos novos usam chaves privadas.
 */
export async function prepararMidiaPdf(visita: Laudo): Promise<Laudo> {
  const fotos = await Promise.all(
    (visita.fotos ?? []).map(async (foto) => ({
      ...foto,
      url: await fotoDataUrl(foto.url),
    })),
  )

  const assinatura = visita.assinatura
    ? {
        ...visita.assinatura,
        url: await assinaturaDataUrl(visita.assinatura.url),
      }
    : null

  return { ...visita, fotos, assinatura }
}

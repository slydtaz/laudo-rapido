import sharp from 'sharp'

import {
  extrairDataUrl,
  ImagemInvalida,
  TamanhoMidiaExcedido,
} from '../storage/client'

/** Avatares e logos são pequenos e ficam no banco como WebP otimizado. */
export const TAMANHO_MAXIMO_AVATAR_BYTES = 2 * 1024 * 1024
export const LADO_AVATAR = 256

export async function processarAvatar(dataUrl: string): Promise<string> {
  const { buffer, mime } = extrairDataUrl(dataUrl, TAMANHO_MAXIMO_AVATAR_BYTES)
  if (!buffer.length) throw new ImagemInvalida('Imagem vazia.')

  try {
    const otimizada = await sharp(buffer, {
      limitInputPixels: 25_000_000,
      failOn: 'error',
    })
      .rotate()
      .resize(LADO_AVATAR, LADO_AVATAR, { fit: 'cover', position: 'centre' })
      .webp({ quality: 82 })
      .toBuffer()

    if (!otimizada.length) throw new ImagemInvalida('Não foi possível processar a imagem.')
    return `data:image/webp;base64,${otimizada.toString('base64')}`
  } catch (erro) {
    if (erro instanceof ImagemInvalida || erro instanceof TamanhoMidiaExcedido) throw erro
    throw new ImagemInvalida('A imagem enviada não pôde ser processada.')
  }
}

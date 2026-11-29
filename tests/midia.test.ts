import { describe, expect, it } from 'vitest'
import sharp from 'sharp'

import {
  extrairDataUrl,
  ImagemInvalida,
  normalizarAssinatura,
  normalizarFoto,
  salvarFoto,
  TAMANHO_MAXIMO_FOTO_BYTES,
  TamanhoMidiaExcedido,
} from '../src/lib/storage/client'

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

describe('validação de mídia no servidor', () => {
  it('normaliza assinatura para PNG', async () => {
    const png = await normalizarAssinatura(PNG_1X1)
    expect(png.byteLength).toBeGreaterThan(0)
    expect(png.subarray(1, 4).toString()).toBe('PNG')
  })

  it('rejeita MIME de foto inválido antes do storage', async () => {
    await expect(salvarFoto('v-1', Buffer.from('x'), 'application/pdf')).rejects.toThrow()
  })

  it('confere o formato real em vez de confiar no MIME informado', async () => {
    const png = await sharp({
      create: {
        width: 20,
        height: 10,
        channels: 3,
        background: { r: 10, g: 20, b: 30 },
      },
    }).png().toBuffer()

    await expect(normalizarFoto(png, 'image/jpeg')).rejects.toBeInstanceOf(ImagemInvalida)
  })

  it('reprocessa a foto e mantém um formato permitido', async () => {
    const png = await sharp({
      create: {
        width: 2400,
        height: 1200,
        channels: 3,
        background: { r: 10, g: 20, b: 30 },
      },
    }).png().toBuffer()

    const resultado = await normalizarFoto(png, 'image/png')
    const metadados = await sharp(resultado.buffer).metadata()
    expect(resultado.mime).toBe('image/png')
    expect(metadados.format).toBe('png')
    expect(metadados.width).toBeLessThanOrEqual(2048)
    expect(metadados.height).toBeLessThanOrEqual(2048)
  })

  it('limita data URLs antes de decodificar base64', () => {
    const enorme = `data:image/png;base64,${'A'.repeat(Math.ceil(TAMANHO_MAXIMO_FOTO_BYTES * 4 / 3) + 100)}`
    expect(() => extrairDataUrl(enorme)).toThrow(TamanhoMidiaExcedido)
  })

  it('rejeita conteúdo que não é uma imagem válida', async () => {
    await expect(normalizarFoto(Buffer.from('não é uma imagem'), 'image/png'))
      .rejects.toBeInstanceOf(ImagemInvalida)
  })
})

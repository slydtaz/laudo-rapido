import { randomUUID } from 'node:crypto'

import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import sharp from 'sharp'

export const MIMES_FOTO: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export const TAMANHO_MAXIMO_FOTO_BYTES = 4 * 1024 * 1024
export const TAMANHO_MAXIMO_FOTO_DATA_URL_BYTES = 3 * 1024 * 1024
export const TAMANHO_MAXIMO_ASSINATURA_BYTES = 1 * 1024 * 1024
export const TAMANHO_MAXIMO_SYNC_BYTES = 4 * 1024 * 1024

const MAX_PIXELS_IMAGEM = 25_000_000
const MAX_LADO_IMAGEM = 8_000
const MAX_LADO_FOTO_NORMALIZADA = 2_048

export class TamanhoMidiaExcedido extends Error {
  constructor(message = 'O arquivo excede o tamanho máximo permitido.') {
    super(message)
    this.name = 'TamanhoMidiaExcedido'
  }
}

export class ImagemInvalida extends Error {
  constructor(message = 'A imagem é inválida ou não corresponde ao formato declarado.') {
    super(message)
    this.name = 'ImagemInvalida'
  }
}

type FormatoImagem = 'jpeg' | 'png' | 'webp'
type MimeImagem = 'image/jpeg' | 'image/png' | 'image/webp'

const FORMATO_POR_MIME: Record<MimeImagem, FormatoImagem> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const MIME_POR_EXTENSAO: Record<string, MimeImagem> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

const DATA_URL_BASE64 = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/i

function validarChaveObjeto(chave: string): string {
  const normalizada = chave.replace(/^\/+/, '')
  const segmentos = normalizada.split('/')
  if (
    !normalizada.startsWith('visitas/') ||
    normalizada.includes('\\') ||
    /[%\u0000-\u001f]/.test(normalizada) ||
    segmentos.some((segmento) => !segmento || segmento === '.' || segmento === '..')
  ) {
    throw new ImagemInvalida('Referência de mídia inválida.')
  }
  return normalizada
}

function configuracaoR2() {
  const accountId = (process.env.R2_ACCOUNT_ID || '').trim()
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim()
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim()
  const bucket = (process.env.R2_BUCKET || '').trim()
  const overrideEndpoint = (process.env.R2_ENDPOINT || '').trim()
  const overridePublico = (process.env.R2_PUBLIC_BASE || '').trim()

  const endpoint =
    overrideEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '')
  // Mantido apenas para reconhecer URLs legadas já persistidas no banco.
  // Novos objetos nunca dependem de domínio público.
  const basePublica =
    overridePublico || (!overrideEndpoint && accountId ? `https://${bucket}.${accountId}.r2.dev` : '')

  if (!accessKeyId || !secretAccessKey || !bucket || !endpoint) {
    throw new Error(
      'Storage não configurado: defina R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET e R2_ACCOUNT_ID (ou R2_ENDPOINT).',
    )
  }

  const urlEndpoint = new URL(endpoint)
  if (
    urlEndpoint.protocol !== 'https:' &&
    !['localhost', '127.0.0.1'].includes(urlEndpoint.hostname)
  ) {
    throw new Error('Storage: R2_ENDPOINT deve usar HTTPS (exceto localhost em desenvolvimento).')
  }

  const forcarPathStyle = /^(1|true|yes)$/i.test((process.env.R2_FORCE_PATH_STYLE || '').trim())

  return {
    bucket,
    basePublica: basePublica || null,
    client: new S3Client({
      region: (process.env.R2_REGION || '').trim() || 'auto',
      endpoint,
      forcePathStyle: forcarPathStyle,
      credentials: { accessKeyId, secretAccessKey },
    }),
  }
}

/**
 * Aceita a chave privada atual ou migra uma URL legada somente quando ela
 * pertence exatamente à base pública configurada para este bucket.
 * URLs arbitrárias nunca são buscadas, evitando SSRF.
 */
export function extrairChaveStorage(referencia: string): string {
  const valor = referencia.trim()
  if (valor.startsWith('visitas/')) {
    return validarChaveObjeto(valor)
  }
  if (!/^https:\/\//i.test(valor)) {
    throw new ImagemInvalida('Referência de mídia inválida.')
  }

  const { basePublica } = configuracaoR2()
  if (!basePublica) {
    throw new ImagemInvalida(
      'A mídia legada usa uma URL pública, mas R2_PUBLIC_BASE não está configurada para migrá-la.',
    )
  }

  let url: URL
  let base: URL
  try {
    url = new URL(valor)
    base = new URL(basePublica)
  } catch {
    throw new ImagemInvalida('Referência de mídia legada inválida.')
  }

  const prefixo = base.pathname.replace(/\/+$/, '')
  const caminhoEsperado = prefixo ? `${prefixo}/` : '/'
  if (
    url.protocol !== 'https:' ||
    url.origin !== base.origin ||
    !url.pathname.startsWith(caminhoEsperado) ||
    url.username ||
    url.password
  ) {
    throw new ImagemInvalida('A URL legada não pertence ao domínio configurado do R2.')
  }

  let chave: string
  try {
    chave = decodeURIComponent(url.pathname.slice(caminhoEsperado.length))
  } catch {
    throw new ImagemInvalida('Caminho de mídia legado inválido.')
  }
  return validarChaveObjeto(chave)
}

export function validarMimeFoto(mime: string): void {
  if (!Object.hasOwn(MIMES_FOTO, mime)) {
    throw new ImagemInvalida('Formato de imagem não suportado.')
  }
}

export function validarTamanhoFoto(tamanho: number): void {
  if (!Number.isFinite(tamanho) || tamanho <= 0 || tamanho > TAMANHO_MAXIMO_FOTO_BYTES) {
    throw new TamanhoMidiaExcedido('Cada foto deve ter até 4 MiB.')
  }
}

export function validarTamanhoAssinatura(tamanho: number): void {
  if (
    !Number.isFinite(tamanho) ||
    tamanho <= 0 ||
    tamanho > TAMANHO_MAXIMO_ASSINATURA_BYTES
  ) {
    throw new TamanhoMidiaExcedido('A assinatura deve ter até 1 MiB.')
  }
}

export function extrairDataUrl(
  dataUrl: string,
  maxBytes = TAMANHO_MAXIMO_FOTO_BYTES,
): { mime: string; buffer: Buffer } {
  const maxChars = Math.ceil(maxBytes / 3) * 4 + 64
  if (dataUrl.length > maxChars) {
    throw new TamanhoMidiaExcedido()
  }

  const correspondencia = DATA_URL_BASE64.exec(dataUrl.trim())
  if (!correspondencia) {
    throw new ImagemInvalida('Imagem inválida: esperado um data URL base64 JPEG, PNG ou WebP.')
  }

  const base64 = correspondencia[2]
  if (base64.length % 4 !== 0) {
    throw new ImagemInvalida('Conteúdo base64 inválido.')
  }
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  const tamanhoEstimado = (base64.length / 4) * 3 - padding
  if (tamanhoEstimado > maxBytes) {
    throw new TamanhoMidiaExcedido()
  }

  const buffer = Buffer.from(base64, 'base64')
  if (buffer.length !== tamanhoEstimado || buffer.toString('base64') !== base64) {
    throw new ImagemInvalida('Conteúdo base64 inválido.')
  }

  return { mime: correspondencia[1].toLowerCase(), buffer }
}

async function validarImagem(
  buffer: Buffer,
  mime: string,
  limiteBytes: number,
): Promise<FormatoImagem> {
  if (!buffer.length || buffer.length > limiteBytes) {
    throw new TamanhoMidiaExcedido()
  }
  validarMimeFoto(mime)

  const metadados = await sharp(buffer, {
    limitInputPixels: MAX_PIXELS_IMAGEM,
    failOn: 'error',
  }).metadata().catch(() => {
    throw new ImagemInvalida('Não foi possível decodificar a imagem.')
  })

  const formatoEsperado = FORMATO_POR_MIME[mime as MimeImagem]
  if (metadados.format !== formatoEsperado) {
    throw new ImagemInvalida('O conteúdo da imagem não corresponde ao MIME declarado.')
  }
  if (
    !metadados.width ||
    !metadados.height ||
    metadados.width > MAX_LADO_IMAGEM ||
    metadados.height > MAX_LADO_IMAGEM ||
    metadados.width * metadados.height > MAX_PIXELS_IMAGEM
  ) {
    throw new ImagemInvalida('As dimensões da imagem excedem o limite permitido.')
  }
  return formatoEsperado
}

export async function normalizarFoto(
  buffer: Buffer,
  mime: string,
): Promise<{ buffer: Buffer; mime: string }> {
  const formato = await validarImagem(buffer, mime, TAMANHO_MAXIMO_FOTO_BYTES)
  const pipeline = sharp(buffer, {
    limitInputPixels: MAX_PIXELS_IMAGEM,
    failOn: 'error',
  })
    .rotate()
    .resize({
      width: MAX_LADO_FOTO_NORMALIZADA,
      height: MAX_LADO_FOTO_NORMALIZADA,
      fit: 'inside',
      withoutEnlargement: true,
    })

  let normalizada: Buffer
  try {
    switch (formato) {
      case 'jpeg':
        normalizada = await pipeline.jpeg({ quality: 85 }).toBuffer()
        break
      case 'png':
        normalizada = await pipeline.png({ compressionLevel: 9 }).toBuffer()
        break
      case 'webp':
        normalizada = await pipeline.webp({ quality: 85 }).toBuffer()
        break
    }
  } catch {
    throw new ImagemInvalida('Não foi possível reprocessar a imagem.')
  }

  return { buffer: normalizada, mime }
}

async function enviar(chave: string, corpo: Buffer, mime: string): Promise<string> {
  const { bucket, client } = configuracaoR2()
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: chave,
      Body: corpo,
      ContentType: mime,
    }),
  )
  return chave
}

async function lerObjeto(
  referencia: string,
  limiteBytes: number,
): Promise<{ buffer: Buffer; mime: MimeImagem }> {
  const chave = extrairChaveStorage(referencia)
  const { bucket, client } = configuracaoR2()
  const objeto = await client.send(new GetObjectCommand({ Bucket: bucket, Key: chave }))

  if (typeof objeto.ContentLength === 'number' && objeto.ContentLength > limiteBytes) {
    throw new TamanhoMidiaExcedido('O objeto armazenado excede o tamanho permitido.')
  }
  if (!objeto.Body) {
    throw new ImagemInvalida('O objeto armazenado não possui conteúdo.')
  }

  const buffer = Buffer.from(await objeto.Body.transformToByteArray())
  if (!buffer.length || buffer.length > limiteBytes) {
    throw new TamanhoMidiaExcedido('O objeto armazenado excede o tamanho permitido.')
  }

  const mimeDeclarado = objeto.ContentType?.split(';')[0]?.trim().toLowerCase()
  const mime = mimeDeclarado || MIME_POR_EXTENSAO[chave.split('.').pop()?.toLowerCase() ?? '']
  if (!mime || !Object.hasOwn(MIMES_FOTO, mime)) {
    throw new ImagemInvalida('O objeto armazenado tem um formato não permitido.')
  }
  return { buffer, mime: mime as MimeImagem }
}

export async function fotoDataUrl(referencia: string): Promise<string> {
  const { buffer, mime } = await lerObjeto(referencia, TAMANHO_MAXIMO_FOTO_BYTES)
  const normalizada = await normalizarFoto(buffer, mime)
  return `data:${normalizada.mime};base64,${normalizada.buffer.toString('base64')}`
}

export async function assinaturaDataUrl(referencia: string): Promise<string> {
  const { buffer, mime } = await lerObjeto(referencia, 2 * 1024 * 1024)
  const dataUrl = `data:${mime};base64,${buffer.toString('base64')}`
  const png = await normalizarAssinatura(dataUrl, 2 * 1024 * 1024)
  return `data:image/png;base64,${png.toString('base64')}`
}

export async function normalizarAssinatura(
  dataUrl: string,
  maxBytes = TAMANHO_MAXIMO_ASSINATURA_BYTES,
): Promise<Buffer> {
  const { buffer, mime } = extrairDataUrl(dataUrl, maxBytes)
  await validarImagem(buffer, mime, maxBytes)

  try {
    return await sharp(buffer, {
      limitInputPixels: MAX_PIXELS_IMAGEM,
      failOn: 'error',
    })
      .rotate()
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .resize(1200, 400, { fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer()
  } catch {
    throw new ImagemInvalida('Não foi possível normalizar a assinatura.')
  }
}

export async function salvarAssinatura(visitaId: string, png: Buffer): Promise<string> {
  if (!png.length || png.length > 2 * 1024 * 1024) {
    throw new TamanhoMidiaExcedido('A assinatura normalizada excede o tamanho permitido.')
  }
  const formato = await validarImagem(png, 'image/png', 2 * 1024 * 1024)
  if (formato !== 'png') {
    throw new ImagemInvalida('A assinatura deve ser um PNG.')
  }
  return enviar(`visitas/${visitaId}/assinatura.png`, png, 'image/png')
}

export async function salvarFoto(
  visitaId: string,
  buffer: Buffer,
  mime: string,
): Promise<string> {
  const normalizada = await normalizarFoto(buffer, mime)
  const extensao = MIMES_FOTO[normalizada.mime]
  const chave = `visitas/${visitaId}/fotos/${randomUUID()}.${extensao}`
  return enviar(chave, normalizada.buffer, normalizada.mime)
}

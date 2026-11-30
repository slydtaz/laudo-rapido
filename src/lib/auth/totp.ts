import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'

const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const PASSO_TOTP_SEGUNDOS = 30
const EMISSOR_TOTP = 'LaudoRápido'

function chaveMestra(): Buffer {
  const valor = process.env.TOTP_ENCRYPTION_KEY?.trim()
  if (!valor) throw new Error('TOTP_ENCRYPTION_KEY não configurada.')
  const chave = Buffer.from(valor, 'base64')
  if (chave.length !== 32) {
    throw new Error('TOTP_ENCRYPTION_KEY precisa ser uma chave Base64 de 32 bytes.')
  }
  return chave
}

export function codificarBase32(dados: Buffer): string {
  let bits = 0
  let acumulador = 0
  let resultado = ''
  for (const byte of dados) {
    acumulador = (acumulador << 8) | byte
    bits += 8
    while (bits >= 5) {
      resultado += ALFABETO_BASE32[(acumulador >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) resultado += ALFABETO_BASE32[(acumulador << (5 - bits)) & 31]
  return resultado
}

export function decodificarBase32(valor: string): Buffer {
  const normalizado = valor.toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '')
  let bits = 0
  let acumulador = 0
  const bytes: number[] = []
  for (const caractere of normalizado) {
    const indice = ALFABETO_BASE32.indexOf(caractere)
    if (indice < 0) throw new Error('Segredo TOTP inválido.')
    acumulador = (acumulador << 5) | indice
    bits += 5
    if (bits >= 8) {
      bytes.push((acumulador >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(bytes)
}

export function gerarSegredoTotp(): string {
  return codificarBase32(randomBytes(20))
}

/** AES-256-GCM: IV e tag são armazenados junto ao ciphertext, nunca a chave. */
function derivarSubchave(contexto: string): Buffer {
  return Buffer.from(hkdfSync(
    'sha256',
    chaveMestra(),
    Buffer.from('laudo-rapido:2fa:hkdf:v1'),
    Buffer.from(contexto),
    32,
  ))
}

export function criptografarSegredoTotp(segredo: string): string {
  const iv = randomBytes(12)
  const cifra = createCipheriv('aes-256-gcm', derivarSubchave('totp-secret-encryption'), iv)
  const conteudo = Buffer.concat([cifra.update(segredo, 'utf8'), cifra.final()])
  const tag = cifra.getAuthTag()
  return [iv, tag, conteudo].map((parte) => parte.toString('base64url')).join('.')
}

export function descriptografarSegredoTotp(valor: string): string {
  const [ivTexto, tagTexto, conteudoTexto, extra] = valor.split('.')
  if (!ivTexto || !tagTexto || conteudoTexto === undefined || extra !== undefined) {
    throw new Error('Segredo TOTP armazenado em formato inválido.')
  }
  const iv = Buffer.from(ivTexto, 'base64url')
  const tag = Buffer.from(tagTexto, 'base64url')
  const conteudo = Buffer.from(conteudoTexto, 'base64url')
  if (iv.length !== 12 || tag.length !== 16 || conteudo.length === 0) {
    throw new Error('Segredo TOTP armazenado em formato inválido.')
  }
  const decifra = createDecipheriv('aes-256-gcm', derivarSubchave('totp-secret-encryption'), iv)
  decifra.setAuthTag(tag)
  return Buffer.concat([decifra.update(conteudo), decifra.final()]).toString('utf8')
}

export function calcularTotp(
  segredo: string,
  contador: number,
  digitos = 6,
): string {
  if (!Number.isSafeInteger(contador) || contador < 0 || digitos < 6 || digitos > 8) {
    throw new Error('Parâmetros TOTP inválidos.')
  }
  const mensagem = Buffer.alloc(8)
  mensagem.writeBigUInt64BE(BigInt(contador))
  const hmac = createHmac('sha1', decodificarBase32(segredo)).update(mensagem).digest()
  const deslocamento = hmac[hmac.length - 1] & 0x0f
  const numero =
    ((hmac[deslocamento] & 0x7f) << 24) |
    ((hmac[deslocamento + 1] & 0xff) << 16) |
    ((hmac[deslocamento + 2] & 0xff) << 8) |
    (hmac[deslocamento + 3] & 0xff)
  return String(numero % 10 ** digitos).padStart(digitos, '0')
}

/** Retorna o contador correspondente; rejeita códigos antigos já utilizados. */
export function verificarTotp(
  segredo: string,
  codigo: string,
  agoraMs = Date.now(),
  ultimoContador = -1,
): number | null {
  const informado = codigo.replace(/\s+/g, '')
  if (!/^\d{6}$/.test(informado) || !Number.isFinite(agoraMs)) return null
  const contadorAtual = Math.floor(agoraMs / 1000 / PASSO_TOTP_SEGUNDOS)
  const recebido = Buffer.from(informado, 'utf8')
  for (const deslocamento of [-1, 0, 1]) {
    const contador = contadorAtual + deslocamento
    if (contador < 0 || contador <= ultimoContador) continue
    const esperado = Buffer.from(calcularTotp(segredo, contador), 'utf8')
    if (timingSafeEqual(recebido, esperado)) return contador
  }
  return null
}

export function uriTotp(segredo: string, email: string): string {
  const conta = encodeURIComponent(email.trim().toLowerCase())
  const emissor = encodeURIComponent(EMISSOR_TOTP)
  return `otpauth://totp/${emissor}:${conta}?secret=${segredo}&issuer=${emissor}&algorithm=SHA1&digits=6&period=${PASSO_TOTP_SEGUNDOS}`
}

export function gerarCodigosRecuperacao(quantidade = 10): string[] {
  return Array.from({ length: quantidade }, () => {
    const bruto = randomBytes(12).toString('hex').toUpperCase()
    return bruto.match(/.{1,4}/g)!.join('-')
  })
}

export function hashCodigoRecuperacao(codigo: string): string {
  const normalizado = codigo.replace(/[-\s]/g, '').toUpperCase()
  return createHmac('sha256', derivarSubchave('recovery-code-hmac-pepper'))
    .update(`laudo-rapido:2fa:recovery:v1:${normalizado}`)
    .digest('hex')
}

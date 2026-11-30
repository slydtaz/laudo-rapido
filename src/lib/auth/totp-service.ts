import { createHash, randomBytes } from 'node:crypto'

import { and, eq, gt, isNull } from 'drizzle-orm'

import { db } from '../db/client'
import { desafios2fa, codigosRecuperacao, usuarios } from '../db/schema'
import {
  criptografarSegredoTotp,
  descriptografarSegredoTotp,
  gerarCodigosRecuperacao,
  gerarSegredoTotp,
  hashCodigoRecuperacao,
  uriTotp,
  verificarTotp,
} from './totp'

type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0]
type UsuarioAuth = typeof usuarios.$inferSelect

const DURACAO_CONFIGURACAO_MS = 10 * 60 * 1000
const DURACAO_DESAFIO_MS = 5 * 60 * 1000
const MAX_TENTATIVAS_DESAFIO = 5

function hashDesafio(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function codigoEhTotp(codigo: string): boolean {
  return /^\d{6}$/.test(codigo.replace(/\s/g, ''))
}

/**
 * Valida e consome TOTP ou código de recuperação dentro da transação do
 * chamador. O chamador deve bloquear a linha do usuário com FOR UPDATE.
 */
export async function consumirSegundoFator(
  tx: Transacao,
  usuario: UsuarioAuth,
  codigo: string,
): Promise<boolean> {
  if (!usuario.totpAtivadoEm || !usuario.totpSegredoEnc) return false

  if (codigoEhTotp(codigo)) {
    try {
      const segredo = descriptografarSegredoTotp(usuario.totpSegredoEnc)
      const contador = verificarTotp(
        segredo,
        codigo,
        Date.now(),
        usuario.totpUltimoContador ?? -1,
      )
      if (contador === null) return false
      const condicaoContador = usuario.totpUltimoContador === null
        ? isNull(usuarios.totpUltimoContador)
        : lt(usuarios.totpUltimoContador, contador)
      const [atualizado] = await tx
        .update(usuarios)
        .set({ totpUltimoContador: contador })
        .where(and(eq(usuarios.id, usuario.id), condicaoContador))
        .returning({ id: usuarios.id })
      return Boolean(atualizado)
    } catch {
      return false
    }
  }

  let hash: string
  try {
    hash = hashCodigoRecuperacao(codigo)
  } catch {
    return false
  }
  const [consumido] = await tx
    .update(codigosRecuperacao)
    .set({ usadoEm: new Date() })
    .where(
      and(
        eq(codigosRecuperacao.usuarioId, usuario.id),
        eq(codigosRecuperacao.hash, hash),
        isNull(codigosRecuperacao.usadoEm),
      ),
    )
    .returning({ id: codigosRecuperacao.id })
  return Boolean(consumido)
}

/** Cria o segredo pendente; ainda não ativa a proteção da conta. */
export async function prepararTotp(
  usuarioId: string,
): Promise<{ ok: true; segredo: string; uri: string } | { ok: false; erro: string }> {
  const [usuario] = await db
    .select({ email: usuarios.email, totpAtivadoEm: usuarios.totpAtivadoEm })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .limit(1)
  if (!usuario) return { ok: false, erro: 'Conta não encontrada.' }
  if (usuario.totpAtivadoEm) return { ok: false, erro: 'O autenticador já está ativado.' }

  const segredo = gerarSegredoTotp()
  const cifrado = criptografarSegredoTotp(segredo)
  const expiraEm = new Date(Date.now() + DURACAO_CONFIGURACAO_MS)
  await db
    .update(usuarios)
    .set({ totpPendenteEnc: cifrado, totpPendenteExpiraEm: expiraEm })
    .where(eq(usuarios.id, usuarioId))

  return { ok: true, segredo, uri: uriTotp(segredo, usuario.email) }
}

/** Confirma o código antes de ativar e devolve códigos de recuperação uma vez. */
export async function confirmarTotp(
  usuarioId: string,
  codigo: string,
): Promise<{ ok: true; codigos: string[] } | { ok: false; erro: string }> {
  const resultado = await db.transaction(async (tx) => {
    const [usuario] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId))
      .for('update')
      .limit(1)
    if (!usuario) return { ok: false as const, erro: 'Conta não encontrada.' }
    if (usuario.totpAtivadoEm) return { ok: false as const, erro: 'O autenticador já está ativado.' }
    if (
      !usuario.totpPendenteEnc ||
      !usuario.totpPendenteExpiraEm ||
      usuario.totpPendenteExpiraEm.getTime() <= Date.now()
    ) {
      return { ok: false as const, erro: 'A configuração expirou. Inicie novamente.' }
    }

    let segredo: string
    let contador: number | null
    try {
      segredo = descriptografarSegredoTotp(usuario.totpPendenteEnc)
      contador = verificarTotp(segredo, codigo, Date.now(), -1)
    } catch {
      return { ok: false as const, erro: 'Não foi possível validar o autenticador.' }
    }
    if (contador === null) return { ok: false as const, erro: 'Código do autenticador inválido.' }

    const codigos = gerarCodigosRecuperacao(10)
    await tx.delete(codigosRecuperacao).where(eq(codigosRecuperacao.usuarioId, usuarioId))
    await tx.insert(codigosRecuperacao).values(
      codigos.map((valor) => ({ usuarioId, hash: hashCodigoRecuperacao(valor) })),
    )
    await tx
      .update(usuarios)
      .set({
        totpSegredoEnc: usuario.totpPendenteEnc,
        totpPendenteEnc: null,
        totpPendenteExpiraEm: null,
        totpAtivadoEm: new Date(),
        totpUltimoContador: contador,
      })
      .where(eq(usuarios.id, usuarioId))
    return { ok: true as const, codigos }
  })
  return resultado
}

/** Emite um desafio aleatório que não autentica até receber segundo fator válido. */
export async function criarDesafioTotp(usuarioId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  await db.insert(desafios2fa).values({
    id: hashDesafio(token),
    usuarioId,
    expiraEm: new Date(Date.now() + DURACAO_DESAFIO_MS),
  })
  return token
}

/** Consome um desafio em uma única transação e retorna o usuário autenticado. */
export async function concluirDesafioTotp(
  token: string,
  codigo: string,
): Promise<{ usuarioId: string; empresaId: string } | null> {
  const id = hashDesafio(token)
  return db.transaction(async (tx) => {
    const [desafio] = await tx
      .select()
      .from(desafios2fa)
      .where(eq(desafios2fa.id, id))
      .for('update')
      .limit(1)
    if (
      !desafio ||
      desafio.usadoEm ||
      desafio.expiraEm.getTime() <= Date.now() ||
      desafio.tentativas >= MAX_TENTATIVAS_DESAFIO
    ) {
      return null
    }

    const [usuario] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, desafio.usuarioId))
      .for('update')
      .limit(1)
    if (!usuario || !usuario.totpAtivadoEm || !usuario.totpSegredoEnc) {
      await tx.update(desafios2fa).set({ usadoEm: new Date() }).where(eq(desafios2fa.id, id))
      return null
    }

    const valido = await consumirSegundoFator(tx, usuario, codigo)
    if (!valido) {
      const tentativas = desafio.tentativas + 1
      await tx
        .update(desafios2fa)
        .set({
          tentativas,
          ...(tentativas >= MAX_TENTATIVAS_DESAFIO ? { usadoEm: new Date() } : {}),
        })
        .where(eq(desafios2fa.id, id))
      return null
    }

    await tx.update(desafios2fa).set({ usadoEm: new Date() }).where(eq(desafios2fa.id, id))
    return { usuarioId: usuario.id, empresaId: usuario.empresaId }
  })
}

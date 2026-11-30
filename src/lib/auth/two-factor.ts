import { createHash, randomBytes } from 'node:crypto'

import { and, eq, gt, isNull, lt, or, sql } from 'drizzle-orm'

import { db } from '../db/client'
import { codigosRecuperacao, desafios2fa, sessoes, usuarios } from '../db/schema'
import { hashTokenSessao } from './session'
import {
  descriptografarSegredoTotp,
  criptografarSegredoTotp,
  gerarCodigosRecuperacao,
  gerarSegredoTotp,
  hashCodigoRecuperacao,
  uriTotp,
  verificarTotp,
} from './totp'

type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0]

const DURACAO_DESAFIO_MS = 5 * 60_000
const MAX_TENTATIVAS_DESAFIO = 5
const DURACAO_SEGREDO_PENDENTE_MS = 10 * 60_000

function hashDesafio(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function doisFatoresAtivos(usuario: {
  totpSegredoEnc: string | null
  totpAtivadoEm: Date | null
}): boolean {
  return Boolean(usuario.totpSegredoEnc && usuario.totpAtivadoEm)
}

export async function iniciarConfiguracao2FA(
  usuarioId: string,
  email: string,
): Promise<{ ok: true; segredo: string; uri: string } | { ok: false; erro: string }> {
  const [usuario] = await db
    .select({ ativadoEm: usuarios.totpAtivadoEm })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .limit(1)
  if (!usuario) return { ok: false, erro: 'Conta não encontrada.' }
  if (usuario.ativadoEm) {
    return { ok: false, erro: 'A verificação em duas etapas já está ativa.' }
  }

  const segredo = gerarSegredoTotp()
  await db
    .update(usuarios)
    .set({ totpPendenteEnc: criptografarSegredoTotp(segredo), totpPendenteExpiraEm: new Date(Date.now() + 10 * 60_000) })
    .where(and(eq(usuarios.id, usuarioId), isNull(usuarios.totpAtivadoEm)))

  return { ok: true, segredo, uri: uriTotp(segredo, email) }
}

export async function confirmarConfiguracao2FA(
  usuarioId: string,
  codigo: string,
  tokenAtual: string | null = null,
): Promise<{ ok: true; codigosRecuperacao: string[] } | { ok: false; erro: string }> {
  const codigos = gerarCodigosRecuperacao()
  return db.transaction(async (tx) => {
    const [usuario] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId))
      .limit(1)
      .for('update')

    if (!usuario || usuario.totpAtivadoEm) {
      return { ok: false as const, erro: 'Inicie a configuração novamente.' }
    }
    if (
      !usuario.totpPendenteEnc ||
      !usuario.totpPendenteExpiraEm ||
      usuario.totpPendenteExpiraEm.getTime() <= Date.now()
    ) {
      // Não conserva segredos de configuração expirados no banco.
      if (usuario.totpPendenteEnc || usuario.totpPendenteExpiraEm) {
        await tx.update(usuarios).set({
          totpPendenteEnc: null,
          totpPendenteExpiraEm: null,
        }).where(eq(usuarios.id, usuarioId))
      }
      return { ok: false as const, erro: 'Inicie a configuração novamente.' }
    }

    const segredo = descriptografarSegredoTotp(usuario.totpPendenteEnc)
    const contador = verificarTotp(segredo, codigo)
    if (contador === null) {
      return { ok: false as const, erro: 'Código inválido ou expirado.' }
    }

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
    await tx.delete(codigosRecuperacao).where(eq(codigosRecuperacao.usuarioId, usuarioId))
    await tx.insert(codigosRecuperacao).values(
      codigos.map((codigoRecuperacao) => ({
        usuarioId,
        hash: hashCodigoRecuperacao(codigoRecuperacao),
      })),
    )

    // Ao ativar 2FA, revoga sessões antigas para que aparelhos já conectados
    // não permaneçam autenticados sem passar pelo novo segundo fator.
    const hashesSessao = tokenAtual ? [tokenAtual, hashTokenSessao(tokenAtual)] : ['']
    await tx.delete(sessoes).where(and(
      eq(sessoes.usuarioId, usuarioId),
      sql`${sessoes.id} NOT IN (${hashesSessao[0]}, ${hashesSessao[1] ?? hashesSessao[0]})`,
    ))

    return { ok: true as const, codigosRecuperacao: codigos }
  })
}

async function consumirCodigoRecuperacao(
  executor: Executor,
  usuarioId: string,
  codigo: string,
): Promise<boolean> {
  const [linha] = await executor
    .update(codigosRecuperacao)
    .set({ usadoEm: new Date() })
    .where(
      and(
        eq(codigosRecuperacao.usuarioId, usuarioId),
        eq(codigosRecuperacao.hash, hashCodigoRecuperacao(codigo)),
        isNull(codigosRecuperacao.usadoEm),
      ),
    )
    .returning({ id: codigosRecuperacao.id })
  return Boolean(linha)
}

async function consumirTotp(
  executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
  usuario: typeof usuarios.$inferSelect,
  codigo: string,
): Promise<boolean> {
  if (!usuario.totpSegredoEnc || !usuario.totpAtivadoEm) return false
  const segredo = descriptografarSegredoTotp(usuario.totpSegredoEnc)
  const contador = verificarTotp(segredo, codigo, Date.now(), usuario.totpUltimoContador ?? -1)
  if (contador === null) return false
  const [atualizado] = await executor
    .update(usuarios)
    .set({ totpUltimoContador: contador })
    .where(
      and(
        eq(usuarios.id, usuario.id),
        or(isNull(usuarios.totpUltimoContador), lt(usuarios.totpUltimoContador, contador)),
      ),
    )
    .returning({ id: usuarios.id })
  return Boolean(atualizado)
}

/** Valida e consome um código TOTP ou um código de recuperação de uso único. */
export async function consumirFatorNaTransacao(
  executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
  usuario: typeof usuarios.$inferSelect,
  codigo: string,
): Promise<boolean> {
  const valor = codigo.trim()
  if (/^\d{6}$/.test(valor)) return consumirTotp(executor, usuario, valor)
  if (/^[a-fA-F0-9]{4}(-[a-fA-F0-9]{4}){5}$/.test(valor)) {
    return consumirCodigoRecuperacao(executor, usuario.id, valor)
  }
  return false
}

export async function criarDesafioLogin2FA(usuarioId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  await db.delete(desafios2fa).where(lt(desafios2fa.expiraEm, new Date()))
  await db.insert(desafios2fa).values({
    id: hashDesafio(token),
    usuarioId,
    expiraEm: new Date(Date.now() + DURACAO_DESAFIO_MS),
  })
  return token
}

/** Consome o desafio, o TOTP ou recovery code exatamente uma vez. */
export async function verificarDesafioLogin2FA(
  token: string,
  codigo: string,
): Promise<{ usuarioId: string; empresaId: string } | null> {
  return db.transaction(async (tx) => {
    const agora = new Date()
    const [desafio] = await tx
      .select()
      .from(desafios2fa)
      .where(
        and(
          eq(desafios2fa.id, hashDesafio(token)),
          isNull(desafios2fa.usadoEm),
          gt(desafios2fa.expiraEm, agora),
          lt(desafios2fa.tentativas, MAX_TENTATIVAS_DESAFIO),
        ),
      )
      .limit(1)
      .for('update')
    if (!desafio) return null

    const [usuario] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, desafio.usuarioId))
      .limit(1)
      .for('update')
    if (!usuario || !doisFatoresAtivos(usuario)) return null

    const valido = await consumirFatorNaTransacao(tx, usuario, codigo)
    if (!valido) {
      const tentativas = desafio.tentativas + 1
      await tx
        .update(desafios2fa)
        .set({
          tentativas,
          ...(tentativas >= MAX_TENTATIVAS_DESAFIO ? { usadoEm: agora } : {}),
        })
        .where(eq(desafios2fa.id, desafio.id))
      return null
    }

    await tx.update(desafios2fa).set({ usadoEm: agora }).where(eq(desafios2fa.id, desafio.id))
    return { usuarioId: usuario.id, empresaId: usuario.empresaId }
  })
}

/** Validação preliminar para evitar Argon2 ou outras operações caras com um fator inválido. */
export async function validarFatorSemConsumir(
  usuarioId: string,
  codigo: string,
): Promise<boolean> {
  const [usuario] = await db.select().from(usuarios)
    .where(eq(usuarios.id, usuarioId)).limit(1)
  if (!usuario || !doisFatoresAtivos(usuario)) return false

  const valor = codigo.trim()
  if (/^\d{6}$/.test(valor)) {
    const segredo = descriptografarSegredoTotp(usuario.totpSegredoEnc!)
    return verificarTotp(segredo, valor, Date.now(), usuario.totpUltimoContador ?? -1) !== null
  }
  if (/^[a-fA-F0-9]{4}(-[a-fA-F0-9]{4}){5}$/.test(valor)) {
    const [recuperacao] = await db.select({ id: codigosRecuperacao.id })
      .from(codigosRecuperacao)
      .where(and(
        eq(codigosRecuperacao.usuarioId, usuarioId),
        eq(codigosRecuperacao.hash, hashCodigoRecuperacao(valor)),
        isNull(codigosRecuperacao.usadoEm),
      )).limit(1)
    return Boolean(recuperacao)
  }
  return false
}

/** Informa se a conta exige segundo fator, sem consumir um código. */
export async function requer2FA(usuarioId: string): Promise<boolean> {
  const [usuario] = await db
    .select({ totpSegredoEnc: usuarios.totpSegredoEnc, totpAtivadoEm: usuarios.totpAtivadoEm })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .limit(1)
  return Boolean(usuario && doisFatoresAtivos(usuario))
}

export async function verificarFatorDaConta(
  usuarioId: string,
  codigo: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [usuario] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId))
      .limit(1)
      .for('update')
    if (!usuario || !doisFatoresAtivos(usuario)) return false
    return consumirFatorNaTransacao(tx, usuario, codigo)
  })
}

export async function desativar2FA(
  usuarioId: string,
  codigo: string,
  tokenAtual: string | null,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [usuario] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId))
      .limit(1)
      .for('update')
    if (!usuario || !doisFatoresAtivos(usuario)) return false
    if (!(await consumirFatorNaTransacao(tx, usuario, codigo))) return false

    await tx
      .update(usuarios)
      .set({
        totpSegredoEnc: null,
        totpPendenteEnc: null,
        totpPendenteExpiraEm: null,
        totpAtivadoEm: null,
        totpUltimoContador: null,
      })
      .where(eq(usuarios.id, usuarioId))
    await tx.delete(codigosRecuperacao).where(eq(codigosRecuperacao.usuarioId, usuarioId))
    // Um desafio iniciado antes da desativação não pode continuar emitindo sessão.
    await tx.delete(desafios2fa).where(eq(desafios2fa.usuarioId, usuarioId))
    const hashes = tokenAtual ? [tokenAtual, hashTokenSessao(tokenAtual)] : ['']
    await tx.delete(sessoes).where(
      and(
        eq(sessoes.usuarioId, usuarioId),
        // Preserva somente a sessão atual (também cobre registros legados em texto puro).
        sql`${sessoes.id} NOT IN (${hashes[0]}, ${hashes[1] ?? hashes[0]})`,
      ),
    )
    return true
  })
}

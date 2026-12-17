import { randomUUID } from 'node:crypto'

import { and, desc, eq, gt, isNull, or, sql } from 'drizzle-orm'

import { db } from '../db/client'
import {
  adminBloqueios,
  adminEventos,
  adminRevogados,
  adminTentativas,
} from '../db/schema'
import { categoriaDoEvento } from './eventos'
import { hashIpAdmin, mascararIp } from './ip'
import type { BloqueioAdmin, EventoAdmin, SeveridadeAdmin } from './store-tipos'

const JANELA_SENHA = 15 * 60 * 1000
const LIMITE_SENHA = 8
const LIMITE_EVENTOS = 1000

type LinhaEvento = typeof adminEventos.$inferSelect
type LinhaBloqueio = typeof adminBloqueios.$inferSelect

function eventoDaLinha(linha: LinhaEvento): EventoAdmin {
  return {
    id: linha.id,
    tipo: linha.tipo,
    categoria: linha.categoria as EventoAdmin['categoria'],
    severidade: linha.severidade as SeveridadeAdmin,
    ipHash: linha.ipHash,
    ipMascara: linha.ipMascara,
    detalhe: linha.detalhe,
    criadoEm: new Date(linha.criadoEm).toISOString(),
  }
}

function bloqueioDaLinha(linha: LinhaBloqueio): BloqueioAdmin {
  return {
    ipHash: linha.ipHash,
    ipMascara: linha.ipMascara,
    motivo: linha.motivo,
    criadoEm: new Date(linha.criadoEm).toISOString(),
    expiraEm: linha.expiraEm ? new Date(linha.expiraEm).toISOString() : null,
    criadoPor: linha.criadoPor,
  }
}

export async function registrarEventoAdmin(
  entrada: {
    tipo: string
    categoria?: EventoAdmin['categoria']
    severidade?: SeveridadeAdmin
    ip: string
    detalhe: string
  },
  dedupeSegundos = 0,
): Promise<void> {
  try {
    const ipHash = hashIpAdmin(entrada.ip)
    if (dedupeSegundos > 0) {
      const limite = new Date(Date.now() - dedupeSegundos * 1000)
      const [repetido] = await db
        .select({ id: adminEventos.id })
        .from(adminEventos)
        .where(
          and(
            eq(adminEventos.tipo, entrada.tipo),
            eq(adminEventos.ipHash, ipHash),
            gt(adminEventos.criadoEm, limite),
          ),
        )
        .limit(1)
      if (repetido) return
    }

    await db.insert(adminEventos).values({
      id: randomUUID(),
      tipo: entrada.tipo,
      categoria: entrada.categoria ?? categoriaDoEvento(entrada.tipo),
      severidade: entrada.severidade ?? 'info',
      ipHash,
      ipMascara: mascararIp(entrada.ip),
      detalhe: entrada.detalhe.slice(0, 500),
    })

    await db.execute(sql`
      DELETE FROM admin_eventos
      WHERE id IN (
        SELECT id FROM admin_eventos ORDER BY criado_em DESC OFFSET ${LIMITE_EVENTOS}
      )
    `)
  } catch {
    // Store indisponível não pode derrubar a autenticação.
  }
}

export async function listarEventosAdmin(limite = 100): Promise<EventoAdmin[]> {
  const total = Math.max(1, Math.min(limite, LIMITE_EVENTOS))
  const linhas = await db
    .select()
    .from(adminEventos)
    .orderBy(desc(adminEventos.criadoEm))
    .limit(total)
  return linhas.map((linha) => {
    const evento = eventoDaLinha(linha)
    return {
      ...evento,
      categoria: evento.categoria ?? categoriaDoEvento(evento.tipo),
    }
  })
}

export async function listarBloqueiosAdmin(): Promise<BloqueioAdmin[]> {
  const agora = new Date()
  const linhas = await db
    .select()
    .from(adminBloqueios)
    .where(
      or(isNull(adminBloqueios.expiraEm), gt(adminBloqueios.expiraEm, agora)),
    )
    .orderBy(desc(adminBloqueios.criadoEm))
  return linhas.map(bloqueioDaLinha)
}

export async function ipBloqueadoAdmin(ip: string): Promise<boolean> {
  try {
    const ipHash = hashIpAdmin(ip)
    const agora = new Date()
    const [linha] = await db
      .select({ ipHash: adminBloqueios.ipHash })
      .from(adminBloqueios)
      .where(
        and(
          eq(adminBloqueios.ipHash, ipHash),
          or(isNull(adminBloqueios.expiraEm), gt(adminBloqueios.expiraEm, agora)),
        ),
      )
      .limit(1)
    return Boolean(linha)
  } catch {
    return false
  }
}

export async function bloquearIpHashAdmin(entrada: {
  ipHash: string
  ipMascara: string
  motivo: string
  horas: number | null
  criadoPor: string
}): Promise<BloqueioAdmin> {
  const agora = new Date()
  const expiraEm =
    entrada.horas === null
      ? null
      : new Date(agora.getTime() + entrada.horas * 60 * 60 * 1000)
  const valores = {
    ipHash: entrada.ipHash,
    ipMascara: entrada.ipMascara.slice(0, 80),
    motivo: entrada.motivo.slice(0, 300),
    criadoEm: agora,
    expiraEm,
    criadoPor: entrada.criadoPor.slice(0, 120),
  }
  const [linha] = await db
    .insert(adminBloqueios)
    .values(valores)
    .onConflictDoUpdate({
      target: adminBloqueios.ipHash,
      set: {
        ipMascara: valores.ipMascara,
        motivo: valores.motivo,
        criadoEm: valores.criadoEm,
        expiraEm: valores.expiraEm,
        criadoPor: valores.criadoPor,
      },
    })
    .returning()
  return bloqueioDaLinha(linha)
}

export async function bloquearIpAdmin(entrada: {
  ip: string
  motivo: string
  horas: number | null
  criadoPor: string
}): Promise<BloqueioAdmin> {
  return bloquearIpHashAdmin({
    ipHash: hashIpAdmin(entrada.ip),
    ipMascara: mascararIp(entrada.ip),
    motivo: entrada.motivo,
    horas: entrada.horas,
    criadoPor: entrada.criadoPor,
  })
}

export async function desbloquearIpAdmin(ipHash: string): Promise<void> {
  await db.delete(adminBloqueios).where(eq(adminBloqueios.ipHash, ipHash))
}

export async function revogarSessaoAdmin(jti: string, expiraEm: string): Promise<void> {
  const agora = new Date()
  await db.delete(adminRevogados).where(sql`${adminRevogados.expiraEm} <= ${agora}`)
  await db
    .insert(adminRevogados)
    .values({ jti, expiraEm: new Date(expiraEm) })
    .onConflictDoUpdate({
      target: adminRevogados.jti,
      set: { expiraEm: new Date(expiraEm) },
    })
  await db.execute(sql`
    DELETE FROM admin_revogados
    WHERE jti IN (
      SELECT jti FROM admin_revogados ORDER BY expira_em DESC OFFSET 2000
    )
  `)
}

export async function sessaoRevogadaAdmin(jti: string): Promise<boolean> {
  try {
    const [linha] = await db
      .select({ jti: adminRevogados.jti })
      .from(adminRevogados)
      .where(
        and(
          eq(adminRevogados.jti, jti),
          gt(adminRevogados.expiraEm, new Date()),
        ),
      )
      .limit(1)
    return Boolean(linha)
  } catch {
    return false
  }
}

export async function podeTentarSenhaAdmin(ipHash: string): Promise<boolean> {
  try {
    const [linha] = await db
      .select()
      .from(adminTentativas)
      .where(eq(adminTentativas.ipHash, ipHash))
      .limit(1)
    if (!linha || new Date(linha.expiraEm).getTime() <= Date.now()) return true
    return linha.contagem < LIMITE_SENHA
  } catch {
    return true
  }
}

export async function registrarFalhaSenhaAdmin(ipHash: string): Promise<void> {
  await db
    .insert(adminTentativas)
    .values({
      ipHash,
      contagem: 1,
      expiraEm: new Date(Date.now() + JANELA_SENHA),
    })
    .onConflictDoUpdate({
      target: adminTentativas.ipHash,
      set: {
        contagem: sql`CASE WHEN ${adminTentativas.expiraEm} <= now() THEN 1 ELSE ${adminTentativas.contagem} + 1 END`,
        expiraEm: sql`CASE WHEN ${adminTentativas.expiraEm} <= now() THEN now() + interval '15 minutes' ELSE ${adminTentativas.expiraEm} END`,
      },
    })
  await db
    .delete(adminTentativas)
    .where(sql`${adminTentativas.expiraEm} <= now()`)
}

export async function limparTentativasSenhaAdmin(ipHash: string): Promise<void> {
  await db.delete(adminTentativas).where(eq(adminTentativas.ipHash, ipHash))
}

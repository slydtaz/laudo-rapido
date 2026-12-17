import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'

import { categoriaDoEvento } from './eventos'
import { hashIpAdmin, mascararIp } from './ip'
import type { BloqueioAdmin, EventoAdmin, SeveridadeAdmin } from './store-tipos'

type RevogadoAdmin = { jti: string; expiraEm: string }
type TentativaSenhaAdmin = { contagem: number; expiraEm: string }

const JANELA_SENHA = 15 * 60 * 1000
const LIMITE_SENHA = 8

const DIR = process.env.ADMIN_STORE_DIR?.trim() || '.data/admin'
const LIMITE_EVENTOS = 1000

let fila: Promise<unknown> = Promise.resolve()
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const proxima = fila.then(fn, fn)
  fila = proxima.catch(() => undefined)
  return proxima
}

function arquivo(nome: string) {
  return path.join(DIR, nome)
}

type CacheArquivo = { mtimeMs: number; size: number; dados: unknown }
const cacheArquivos = new Map<string, CacheArquivo>()

/**
 * Cache por mtime: o painel lê eventos/bloqueios/revogados em toda requisição.
 * Reler e reprocessar o JSON do disco a cada acesso deixava o admin lento;
 * o stat continua detectando alterações feitas fora deste processo.
 */
async function lerJson<T>(nome: string, padrao: T): Promise<T> {
  const caminho = arquivo(nome)
  try {
    const info = await fs.stat(caminho)
    const emCache = cacheArquivos.get(caminho)
    if (emCache && emCache.mtimeMs === info.mtimeMs && emCache.size === info.size) {
      return structuredClone(emCache.dados) as T
    }
    const bruto = await fs.readFile(caminho, 'utf8')
    const dados = JSON.parse(bruto) as T
    cacheArquivos.set(caminho, { mtimeMs: info.mtimeMs, size: info.size, dados })
    return structuredClone(dados)
  } catch {
    return padrao
  }
}

async function gravarJson(nome: string, dados: unknown): Promise<void> {
  await fs.mkdir(DIR, { recursive: true })
  const destino = arquivo(nome)
  const temporario = `${destino}.${process.pid}.${Date.now()}.tmp`
  await fs.writeFile(temporario, JSON.stringify(dados), 'utf8')
  await fs.rename(temporario, destino)
  cacheArquivos.delete(destino)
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
    await serial(async () => {
      const eventos = await lerJson<EventoAdmin[]>('eventos.json', [])
      if (dedupeSegundos > 0) {
        const limite = Date.now() - dedupeSegundos * 1000
        const repetido = eventos.some(
          (evento) =>
            evento.tipo === entrada.tipo &&
            new Date(evento.criadoEm).getTime() > limite &&
            evento.ipHash === ipHash,
        )
        if (repetido) return
      }
      eventos.unshift({
        id: randomUUID(),
        tipo: entrada.tipo,
        categoria: entrada.categoria ?? categoriaDoEvento(entrada.tipo),
        severidade: entrada.severidade ?? 'info',
        ipHash,
        ipMascara: mascararIp(entrada.ip),
        detalhe: entrada.detalhe.slice(0, 500),
        criadoEm: new Date().toISOString(),
      })
      await gravarJson('eventos.json', eventos.slice(0, LIMITE_EVENTOS))
    })
  } catch {
    // Store indisponível não pode derrubar a autenticação.
  }
}

export async function listarEventosAdmin(limite = 100): Promise<EventoAdmin[]> {
  const eventos = await lerJson<EventoAdmin[]>('eventos.json', [])
  return eventos
    .slice(0, Math.max(1, Math.min(limite, LIMITE_EVENTOS)))
    .map((evento) => ({
      ...evento,
      categoria: evento.categoria ?? categoriaDoEvento(evento.tipo),
    }))
}

export async function listarBloqueiosAdmin(): Promise<BloqueioAdmin[]> {
  const agora = Date.now()
  const bloqueios = await lerJson<BloqueioAdmin[]>('bloqueios.json', [])
  return bloqueios
    .filter((b) => !b.expiraEm || new Date(b.expiraEm).getTime() > agora)
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
}

export async function ipBloqueadoAdmin(ip: string): Promise<boolean> {
  try {
    const ipHash = hashIpAdmin(ip)
    const bloqueios = await listarBloqueiosAdmin()
    return bloqueios.some((b) => b.ipHash === ipHash)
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
  return serial(async () => {
    const agora = new Date()
    const expiraEm =
      entrada.horas === null
        ? null
        : new Date(agora.getTime() + entrada.horas * 60 * 60 * 1000).toISOString()
    const bloqueios = await lerJson<BloqueioAdmin[]>('bloqueios.json', [])
    const novo: BloqueioAdmin = {
      ipHash: entrada.ipHash,
      ipMascara: entrada.ipMascara.slice(0, 80),
      motivo: entrada.motivo.slice(0, 300),
      criadoEm: agora.toISOString(),
      expiraEm,
      criadoPor: entrada.criadoPor.slice(0, 120),
    }
    const semDuplicado = bloqueios.filter((b) => b.ipHash !== entrada.ipHash)
    await gravarJson('bloqueios.json', [novo, ...semDuplicado].slice(0, 500))
    return novo
  })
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
  await serial(async () => {
    const bloqueios = await lerJson<BloqueioAdmin[]>('bloqueios.json', [])
    await gravarJson(
      'bloqueios.json',
      bloqueios.filter((b) => b.ipHash !== ipHash),
    )
  })
}

export async function revogarSessaoAdmin(jti: string, expiraEm: string): Promise<void> {
  await serial(async () => {
    const agora = Date.now()
    const atuais = await lerJson<RevogadoAdmin[]>('revogados.json', [])
    const validos = atuais.filter((item) => new Date(item.expiraEm).getTime() > agora)
    if (!validos.some((item) => item.jti === jti)) {
      validos.push({ jti, expiraEm })
    }
    await gravarJson('revogados.json', validos.slice(-2000))
  })
}

export async function sessaoRevogadaAdmin(jti: string): Promise<boolean> {
  try {
    const agora = Date.now()
    const revogados = await lerJson<RevogadoAdmin[]>('revogados.json', [])
    return revogados.some(
      (item) => item.jti === jti && new Date(item.expiraEm).getTime() > agora,
    )
  } catch {
    return false
  }
}

export async function podeTentarSenhaAdmin(ipHash: string): Promise<boolean> {
  try {
    const agora = Date.now()
    const tentativas = await lerJson<Record<string, TentativaSenhaAdmin>>(
      'tentativas.json',
      {},
    )
    const atual = tentativas[ipHash]
    if (!atual || new Date(atual.expiraEm).getTime() <= agora) return true
    return atual.contagem < LIMITE_SENHA
  } catch {
    return true
  }
}

export async function registrarFalhaSenhaAdmin(ipHash: string): Promise<void> {
  await serial(async () => {
    const agora = Date.now()
    const tentativas = await lerJson<Record<string, TentativaSenhaAdmin>>(
      'tentativas.json',
      {},
    )
    const atual = tentativas[ipHash]
    if (!atual || new Date(atual.expiraEm).getTime() <= agora) {
      tentativas[ipHash] = {
        contagem: 1,
        expiraEm: new Date(agora + JANELA_SENHA).toISOString(),
      }
    } else {
      atual.contagem += 1
    }
    for (const [chave, valor] of Object.entries(tentativas)) {
      if (new Date(valor.expiraEm).getTime() <= agora) delete tentativas[chave]
    }
    await gravarJson('tentativas.json', tentativas)
  })
}

export async function limparTentativasSenhaAdmin(ipHash: string): Promise<void> {
  await serial(async () => {
    const tentativas = await lerJson<Record<string, TentativaSenhaAdmin>>(
      'tentativas.json',
      {},
    )
    if (tentativas[ipHash]) {
      delete tentativas[ipHash]
      await gravarJson('tentativas.json', tentativas)
    }
  })
}

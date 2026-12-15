import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'

import type { EmailRelatoStatus, Relato, StatusRelato } from './store-tipos'

const DIR = process.env.ADMIN_STORE_DIR?.trim() || '.data/admin'
const LIMITE_RELATOS = 1000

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

export async function listarRelatos(limite = 200): Promise<Relato[]> {
  const relatos = await lerJson<Relato[]>('relatos.json', [])
  return relatos
    .slice()
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    .slice(0, Math.max(1, Math.min(limite, LIMITE_RELATOS)))
}

export async function criarRelato(
  entrada: Omit<Relato, 'id' | 'status' | 'criadoEm' | 'emailStatus' | 'emailErro'> & {
    emailStatus?: EmailRelatoStatus
  },
): Promise<Relato> {
  return serial(async () => {
    const relatos = await lerJson<Relato[]>('relatos.json', [])
    const novo: Relato = {
      id: randomUUID(),
      categoria: entrada.categoria,
      status: 'novo',
      titulo: entrada.titulo.slice(0, 120),
      descricao: entrada.descricao.slice(0, 4000),
      pagina: entrada.pagina.slice(0, 200),
      contato: entrada.contato ? entrada.contato.slice(0, 160) : null,
      autorEmail: entrada.autorEmail ? entrada.autorEmail.slice(0, 160) : null,
      empresaId: entrada.empresaId,
      userAgent: entrada.userAgent.slice(0, 180),
      criadoEm: new Date().toISOString(),
      emailStatus: entrada.emailStatus ?? 'pendente',
      emailErro: null,
    }
    await gravarJson('relatos.json', [novo, ...relatos].slice(0, LIMITE_RELATOS))
    return structuredClone(novo)
  })
}

export async function atualizarEmailRelato(
  id: string,
  status: EmailRelatoStatus,
  erro?: string,
): Promise<void> {
  await serial(async () => {
    const relatos = await lerJson<Relato[]>('relatos.json', [])
    let mudou = false
    const atualizados = relatos.map((relato) => {
      if (relato.id !== id) return relato
      mudou = true
      return {
        ...relato,
        emailStatus: status,
        emailErro: erro ? erro.slice(0, 300) : null,
      }
    })
    if (mudou) await gravarJson('relatos.json', atualizados)
  })
}

export async function atualizarStatusRelato(
  id: string,
  status: StatusRelato,
): Promise<Relato | null> {
  return serial(async () => {
    const relatos = await lerJson<Relato[]>('relatos.json', [])
    let atualizado: Relato | null = null
    const lista = relatos.map((relato) => {
      if (relato.id !== id) return relato
      atualizado = { ...relato, status }
      return atualizado
    })
    if (atualizado) await gravarJson('relatos.json', lista)
    return atualizado ? structuredClone(atualizado) : null
  })
}

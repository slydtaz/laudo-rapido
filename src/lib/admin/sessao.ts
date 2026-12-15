import { randomUUID } from 'node:crypto'

import { cookies } from 'next/headers'

import { cookieSeguroAdmin, fatoresAdmin } from './config'
import { hashIpAdmin, ipAdmin } from './ip'
import { revogarSessaoAdmin, sessaoRevogadaAdmin } from './store'
import {
  COOKIE_ADMIN_PENDENTE,
  COOKIE_ADMIN_SESSAO,
  assinarTokenAdmin,
  lerTokenAdmin,
  type FatorAdmin,
  type PendenteAdmin,
  type SessaoAdmin,
} from './token'

const TTL_PENDENTE = 15 * 60
const TTL_SESSAO = 8 * 60 * 60

function opcoesCookie(maxAge: number, sameSite: 'lax' | 'strict') {
  return {
    httpOnly: true,
    secure: cookieSeguroAdmin(),
    sameSite,
    path: '/',
    maxAge,
  } as const
}

/** Sessão do admin é cookie de sessão: fechar o navegador exige login de novo. */
function opcoesSessao() {
  return {
    httpOnly: true,
    secure: cookieSeguroAdmin(),
    sameSite: 'strict' as const,
    path: '/',
  }
}

export function ipHashDaRequisicao(req: Request): string {
  return hashIpAdmin(ipAdmin(req))
}

export async function lerPendenteAdmin(): Promise<PendenteAdmin | null> {
  const jar = await cookies()
  const dados = lerTokenAdmin<PendenteAdmin>(jar.get(COOKIE_ADMIN_PENDENTE)?.value)
  if (!dados || dados.tipo !== 'pendente' || !Array.isArray(dados.fatores)) return null
  return dados
}

export async function lerSessaoAdmin(): Promise<SessaoAdmin | null> {
  const jar = await cookies()
  const dados = lerTokenAdmin<SessaoAdmin>(jar.get(COOKIE_ADMIN_SESSAO)?.value)
  if (!dados || dados.tipo !== 'sessao' || !Array.isArray(dados.fatores)) return null
  if (dados.jti && (await sessaoRevogadaAdmin(dados.jti))) return null
  return dados
}

export function faltamFatores(fatores: FatorAdmin[]): FatorAdmin[] {
  return fatoresAdmin().filter((fator) => !fatores.includes(fator))
}

export async function adicionarFatorAdmin(
  fator: FatorAdmin,
  req: Request,
  extras: Partial<Pick<PendenteAdmin, 'githubLogin' | 'googleEmail'>> = {},
  fatoresBase: FatorAdmin[] = [],
): Promise<{ completo: boolean; fatores: FatorAdmin[]; faltantes: FatorAdmin[] }> {
  const ipHash = ipHashDaRequisicao(req)
  const exigidos = fatoresAdmin()
  const anterior = await lerPendenteAdmin()
  const mesmaOrigem = anterior && anterior.ipHash === ipHash
  const fatores = new Set<FatorAdmin>(mesmaOrigem ? anterior.fatores : fatoresBase)
  fatores.add(fator)

  const lista = Array.from(fatores)
  const faltantes = faltamFatores(lista)
  const dados = {
    ipHash,
    githubLogin: extras.githubLogin ?? (mesmaOrigem ? anterior.githubLogin : undefined),
    googleEmail: extras.googleEmail ?? (mesmaOrigem ? anterior.googleEmail : undefined),
  }

  const jar = await cookies()

  if (faltantes.length === 0) {
    const sessao = assinarTokenAdmin(
      {
        tipo: 'sessao',
        jti: randomUUID(),
        fatores: lista.filter((item) => exigidos.includes(item)),
        ...dados,
      },
      TTL_SESSAO,
    )
    if (!sessao) throw new Error('ADMIN_SESSION_SECRET ausente.')
    jar.set(COOKIE_ADMIN_SESSAO, sessao, opcoesSessao())
    jar.delete(COOKIE_ADMIN_PENDENTE)
    return { completo: true, fatores: lista, faltantes: [] }
  }

  const pendente = assinarTokenAdmin(
    { tipo: 'pendente', fatores: lista, ...dados },
    TTL_PENDENTE,
  )
  if (!pendente) throw new Error('ADMIN_SESSION_SECRET ausente.')
  jar.set(COOKIE_ADMIN_PENDENTE, pendente, opcoesCookie(TTL_PENDENTE, 'lax'))
  return { completo: false, fatores: lista, faltantes }
}

export async function apagarSessaoAdmin(): Promise<void> {
  const jar = await cookies()
  const dados = lerTokenAdmin<SessaoAdmin>(jar.get(COOKIE_ADMIN_SESSAO)?.value)
  if (dados?.jti) {
    try {
      await revogarSessaoAdmin(
        dados.jti,
        new Date(dados.exp * 1000).toISOString(),
      )
    } catch {
      // Sem store, o cookie ainda é apagado; a sessão expira em 8h.
    }
  }
  jar.delete(COOKIE_ADMIN_SESSAO)
  jar.delete(COOKIE_ADMIN_PENDENTE)
}

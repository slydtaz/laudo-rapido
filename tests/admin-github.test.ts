import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fatoresAdmin, githubAdminConfig } from '@/lib/admin/config'
import {
  loginGithubPermitido,
  montarUrlGithub,
  type GithubAdminConfig,
} from '@/lib/admin/github'
import { criarEntradaAdmin, verificarEntradaAdmin } from '@/lib/admin/entrada'
import { mascararIp } from '@/lib/admin/ip'
import { assinarTokenAdmin, lerTokenAdmin } from '@/lib/admin/token'

const original = { ...process.env }

function restaurarEnv() {
  for (const chave of Object.keys(process.env)) {
    if (!(chave in original)) delete process.env[chave]
  }
  Object.assign(process.env, original)
}

beforeEach(() => {
  process.env.ADMIN_SESSION_SECRET = 'a'.repeat(64)
  process.env.ADMIN_GITHUB_LOGINS = 'slydtaz,OutroUsuario'
  process.env.GITHUB_CLIENT_ID = 'client-id-teste'
  process.env.GITHUB_CLIENT_SECRET = 'client-secret-teste'
  process.env.ADMIN_BASE_URL = 'http://localhost:3100'
  delete process.env.GITHUB_ADMIN_REDIRECT_URI
  delete process.env.ADMIN_FATORES
})

afterEach(() => {
  vi.useRealTimers()
  restaurarEnv()
})

describe('OAuth GitHub do admin', () => {
  it('monta a URL sem expor o client secret', () => {
    const cfg: GithubAdminConfig = {
      clientId: 'abc',
      clientSecret: 'segredo-nao-pode-vazar',
      redirectUri: 'http://localhost:3100/api/v1/admin/auth/github/callback',
    }
    const url = new URL(montarUrlGithub(cfg, 'state-123'))
    expect(url.origin).toBe('https://github.com')
    expect(url.pathname).toBe('/login/oauth/authorize')
    expect(url.searchParams.get('client_id')).toBe('abc')
    expect(url.searchParams.get('state')).toBe('state-123')
    expect(url.searchParams.get('scope')).toBe('read:user user:email')
    expect(url.searchParams.get('allow_signup')).toBe('false')
    expect(url.toString()).not.toContain('segredo-nao-pode-vazar')
  })

  it('aceita apenas os logins da allowlist', () => {
    expect(loginGithubPermitido('slydtaz')).toBe(true)
    expect(loginGithubPermitido('SlydTaz')).toBe(true)
    expect(loginGithubPermitido('outra-conta')).toBe(false)
  })

  it('deriva o callback do ADMIN_BASE_URL', () => {
    const cfg = githubAdminConfig()
    expect(cfg?.redirectUri).toBe(
      'http://localhost:3100/api/v1/admin/auth/github/callback',
    )
  })

  it('falha fechado sem client id/secret', () => {
    delete process.env.GITHUB_CLIENT_ID
    expect(githubAdminConfig()).toBeNull()
    process.env.GITHUB_CLIENT_ID = 'client-id-teste'
    delete process.env.GITHUB_CLIENT_SECRET
    expect(githubAdminConfig()).toBeNull()
  })

  it('usa os três fatores por padrão', () => {
    expect(fatoresAdmin()).toEqual(['google', 'github', 'senha'])
    process.env.ADMIN_FATORES = 'github, senha, inválido'
    expect(fatoresAdmin()).toEqual(['github', 'senha'])
  })
})

describe('token assinado do admin', () => {
  it('faz round-trip e rejeita adulteração', () => {
    const token = assinarTokenAdmin({ tipo: 'teste', valor: 42 }, 60)
    expect(token).toBeTruthy()
    const dados = lerTokenAdmin<{ tipo: string; valor: number; exp: number }>(token)
    expect(dados?.tipo).toBe('teste')
    expect(dados?.valor).toBe(42)

    const posicao = Math.floor(token!.length / 2)
    const adulterado = `${token!.slice(0, posicao)}${token![posicao] === 'a' ? 'b' : 'a'}${token!.slice(posicao + 1)}`
    expect(lerTokenAdmin(adulterado)).toBeNull()
  })

  it('rejeita token expirado', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    const token = assinarTokenAdmin({ tipo: 'teste' }, 1)
    vi.advanceTimersByTime(2_000)
    expect(lerTokenAdmin(token)).toBeNull()
  })

  it('não assina sem segredo', () => {
    delete process.env.ADMIN_SESSION_SECRET
    expect(assinarTokenAdmin({ tipo: 'teste' }, 60)).toBeNull()
  })
})

describe('entrada do admin pela home', () => {
  it('assina e valida o link de entrada', () => {
    const token = criarEntradaAdmin('usuario-1')
    expect(token).toBeTruthy()
    expect(verificarEntradaAdmin(token!)).toBe(true)
    expect(verificarEntradaAdmin(undefined)).toBe(false)
    expect(verificarEntradaAdmin(`${token}x`)).toBe(false)
  })
})

describe('máscara de IP', () => {
  it('esconde o último octeto IPv4', () => {
    expect(mascararIp('203.0.113.24')).toBe('203.0.113.x')
  })

  it('encurta IPv6 sem expor o sufixo', () => {
    expect(mascararIp('2001:db8:3333:4444:5555:6666:7777:8888')).toBe('2001:db8:3333::…')
  })

  it('trata o modo local', () => {
    expect(mascararIp('local')).toBe('local')
  })
})

import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'

import { POST as criarModelo } from '../src/app/api/v1/modelos/route'
import { criarSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, modelosVisita, planosEmpresa, usuarios } from '../src/lib/db/schema'

const EMAIL_PERMITIDO_ORIGINAL = process.env.EMAIL_PERMITIDO
let token = ''
let empresaId = ''

function arquivosFonte(diretorio: string): string[] {
  return readdirSync(diretorio, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = path.join(diretorio, entrada.name)
    if (entrada.isDirectory()) return arquivosFonte(caminho)
    return /\.(ts|tsx|js|mjs)$/.test(entrada.name) ? [caminho] : []
  })
}

beforeEach(async () => {
  process.env.EMAIL_PERMITIDO = 'sql-guard@example.local'
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Tenant SQL' }).returning()
  empresaId = empresa.id
  await db.insert(planosEmpresa).values({
    empresaId,
    planoId: 'pro',
    status: 'ativa',
  })
  const [usuario] = await db
    .insert(usuarios)
    .values({ empresaId, email: 'sql-guard@example.local' })
    .returning()
  token = await criarSessao(usuario.id, empresaId)
})

afterEach(() => {
  setBancoAtivo(undefined)
  if (EMAIL_PERMITIDO_ORIGINAL === undefined) delete process.env.EMAIL_PERMITIDO
  else process.env.EMAIL_PERMITIDO = EMAIL_PERMITIDO_ORIGINAL
})

describe('proteções contra SQL injection', () => {
  it('confina sql.raw ao executor de migrações versionadas', () => {
    const arquivos = arquivosFonte(path.resolve(process.cwd(), 'src'))
    const usos = arquivos.flatMap((arquivo) => {
      const conteudo = readFileSync(arquivo, 'utf8')
      return /\bsql\s*\.\s*raw\s*\(/.test(conteudo)
        ? [path.relative(process.cwd(), arquivo).split(path.sep).join('/')]
        : []
    })

    // Migrações são arquivos versionados do próprio repositório, não dados de requisição.
    expect(usos).toEqual(['src/lib/db/migrar.ts'])
  })

  it('só aceita identificador literal ou constante em sql.identifier', () => {
    const arquivos = arquivosFonte(path.resolve(process.cwd(), 'src'))
    const argumentos = arquivos.flatMap((arquivo) => {
      const conteudo = readFileSync(arquivo, 'utf8')
      const relativo = path.relative(process.cwd(), arquivo).split(path.sep).join('/')
      return [...conteudo.matchAll(/\bsql\s*\.\s*identifier\s*\(\s*([^)]*?)\s*\)/g)].map(
        (achado) => ({ arquivo: relativo, argumento: achado[1] }),
      )
    })

    // Identificador não pode ser parametrizado: só literal ou constante do
    // próprio módulo pode ocupar a posição.
    expect(argumentos.length).toBeGreaterThan(0)
    for (const { arquivo, argumento } of argumentos) {
      const literal = /^'[^'$]*'$/.test(argumento) || /^"[^"$]*"$/.test(argumento)
      expect(
        literal || argumento === 'TABELA_CONTROLE_MIGRACOES',
        `${arquivo}: ${argumento}`,
      ).toBe(true)
    }
  })

  it('não usa APIs unsafe do driver SQL na aplicação', () => {
    const arquivos = arquivosFonte(path.resolve(process.cwd(), 'src'))
    const usos = arquivos.flatMap((arquivo) => {
      const conteudo = readFileSync(arquivo, 'utf8')
      return /\b(?:postgres|client|db|tx)\s*\.\s*unsafe\s*\(/.test(conteudo)
        ? [path.relative(process.cwd(), arquivo).split(path.sep).join('/')]
        : []
    })

    expect(usos).toEqual([])
  })

  it('trata payload SQL como texto e ignora o tenant enviado pelo cliente', async () => {
    const [outraEmpresa] = await db.insert(empresas).values({ nome: 'Tenant atacante' }).returning()
    const nome = "Relatório'); DROP TABLE usuarios; --"
    const req = new Request('http://localhost/api/v1/modelos', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: `sessao=${token}`,
      },
      body: JSON.stringify({
        nome,
        campos: [],
        empresaId: outraEmpresa.id,
        autenticado: true,
        isAdmin: true,
      }),
    })

    const resposta = await criarModelo(req)
    expect(resposta.status).toBe(201)
    const json = (await resposta.json()) as { modelo: { id: string } }
    const [modelo] = await db
      .select()
      .from(modelosVisita)
      .where(eq(modelosVisita.id, json.modelo.id))
      .limit(1)

    expect(modelo.nome).toBe(nome)
    expect(modelo.empresaId).toBe(empresaId)
    expect(await db.select().from(usuarios)).toHaveLength(1)
  })
})

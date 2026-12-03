import { afterEach, describe, expect, it } from 'vitest'

import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, usuarios, visitas } from '../src/lib/db/schema'
import {
  CicloPasta,
  criarPasta,
  excluirPasta,
  LimiteProfundidade,
  moverPasta,
  moverVisitaParaPasta,
  PastaDuplicada,
  PastaNaoVazia,
} from '../src/lib/pastas/service'
import { criarVisita } from '../src/lib/visita/service'

afterEach(() => setBancoAtivo(undefined))

async function cenario() {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Laudo Rápido' }).returning()
  const [usuario] = await db
    .insert(usuarios)
    .values({ empresaId: empresa.id, email: 'preview@laudorapido.dev' })
    .returning()
  return { empresa, usuario }
}

describe('pastas de laudos', () => {
  it('cria até quatro níveis e bloqueia o quinto', async () => {
    const { empresa, usuario } = await cenario()
    const raiz = await criarPasta({ nome: 'Clientes' }, empresa.id, usuario.id)
    const nivel2 = await criarPasta({ nome: 'Unidade A', parentId: raiz.id }, empresa.id, usuario.id)
    const nivel3 = await criarPasta({ nome: '2026', parentId: nivel2.id }, empresa.id, usuario.id)
    const nivel4 = await criarPasta({ nome: 'Dezembro', parentId: nivel3.id }, empresa.id, usuario.id)

    await expect(
      criarPasta({ nome: 'Laudo 01', parentId: nivel4.id }, empresa.id, usuario.id),
    ).rejects.toBeInstanceOf(LimiteProfundidade)
  })

  it('recusa nome duplicado no mesmo nível e aceita em níveis diferentes', async () => {
    const { empresa, usuario } = await cenario()
    const raiz = await criarPasta({ nome: 'Clientes' }, empresa.id, usuario.id)
    await expect(
      criarPasta({ nome: 'Clientes' }, empresa.id, usuario.id),
    ).rejects.toBeInstanceOf(PastaDuplicada)

    const filha = await criarPasta({ nome: 'Clientes', parentId: raiz.id }, empresa.id, usuario.id)
    expect(filha.parentId).toBe(raiz.id)
  })

  it('impede mover uma pasta para dentro de sua descendente', async () => {
    const { empresa, usuario } = await cenario()
    const raiz = await criarPasta({ nome: 'Clientes' }, empresa.id, usuario.id)
    const filha = await criarPasta({ nome: 'Unidade', parentId: raiz.id }, empresa.id, usuario.id)
    await expect(moverPasta(raiz.id, filha.id, empresa.id)).rejects.toBeInstanceOf(CicloPasta)
  })

  it('move visita entre pastas e exige pasta vazia para excluir', async () => {
    const { empresa, usuario } = await cenario()
    const pasta = await criarPasta({ nome: 'Clientes' }, empresa.id, usuario.id)
    const visita = await criarVisita(
      {
        clientId: '11111111-1111-4111-8111-111111111111',
        dados: { cliente: 'Padaria', tipo: 'HVAC', observacoes: 'ok' },
        capturadoEm: new Date('2026-12-01T10:00:00Z'),
      },
      empresa.id,
    )

    await moverVisitaParaPasta(visita.id, pasta.id, empresa.id)
    const [atualizada] = await db.select().from(visitas)
    expect(atualizada.pastaId).toBe(pasta.id)

    await expect(excluirPasta(pasta.id, empresa.id)).rejects.toBeInstanceOf(PastaNaoVazia)
    await moverVisitaParaPasta(visita.id, null, empresa.id)
    await excluirPasta(pasta.id, empresa.id)
  })

  it('isola pastas por empresa', async () => {
    const { empresa, usuario } = await cenario()
    const [outraEmpresa] = await db.insert(empresas).values({ nome: 'Outra' }).returning()
    const [outroUsuario] = await db
      .insert(usuarios)
      .values({ empresaId: outraEmpresa.id, email: 'outro@exemplo.com' })
      .returning()

    const pasta = await criarPasta({ nome: 'Clientes' }, empresa.id, usuario.id)
    await expect(
      criarPasta({ nome: 'Unidade', parentId: pasta.id }, outraEmpresa.id, outroUsuario.id),
    ).rejects.toThrow()
  })
})

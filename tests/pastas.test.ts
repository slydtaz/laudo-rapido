import { afterEach, describe, expect, it } from 'vitest'

import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, usuarios, visitas } from '../src/lib/db/schema'
import {
  CicloPasta,
  criarPasta,
  excluirPasta,
  LimiteProfundidade,
  listarPastas,
  moverPasta,
  moverVisitaParaPasta,
  PastaDuplicada,
  PastaNaoVazia,
  renomearPasta,
  SemPermissaoPasta,
} from '../src/lib/pastas/service'
import { criarVisita } from '../src/lib/visita/service'

afterEach(() => setBancoAtivo(undefined))

async function cenario() {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Laudo Rápido' }).returning()
  const [usuario] = await db
    .insert(usuarios)
    .values({ empresaId: empresa.id, email: 'preview@laudorapido.dev', papel: 'proprietario' })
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
    await expect(moverPasta(raiz.id, filha.id, empresa.id, usuario.id)).rejects.toBeInstanceOf(CicloPasta)
  })

  it('mantém pastas pessoais privadas e aceita o mesmo nome para pessoas diferentes', async () => {
    const { empresa, usuario: dono } = await cenario()
    const [outro] = await db
      .insert(usuarios)
      .values({ empresaId: empresa.id, email: 'outro@exemplo.com', papel: 'colaborador' })
      .returning()

    const pastaDoDono = await criarPasta({ nome: 'Meus laudos' }, empresa.id, dono.id)
    const pastaDoOutro = await criarPasta({ nome: 'Meus laudos' }, empresa.id, outro.id)

    const listaDoDono = await listarPastas(empresa.id, dono.id)
    const listaDoOutro = await listarPastas(empresa.id, outro.id)
    expect(listaDoDono.map((pasta) => pasta.id)).toContain(pastaDoDono.id)
    expect(listaDoDono.map((pasta) => pasta.id)).not.toContain(pastaDoOutro.id)
    expect(listaDoOutro.map((pasta) => pasta.id)).toContain(pastaDoOutro.id)
    expect(listaDoOutro.map((pasta) => pasta.id)).not.toContain(pastaDoDono.id)

    await expect(
      renomearPasta(pastaDoDono.id, 'Invadida', empresa.id, outro.id),
    ).rejects.toBeInstanceOf(SemPermissaoPasta)
    await expect(
      excluirPasta(pastaDoDono.id, empresa.id, outro.id),
    ).rejects.toBeInstanceOf(SemPermissaoPasta)
  })

  it('expõe pastas de equipe a todos, mas só gestores criam e alteram', async () => {
    const { empresa, usuario: dono } = await cenario()
    const [colaborador] = await db
      .insert(usuarios)
      .values({ empresaId: empresa.id, email: 'colaborador@exemplo.com', papel: 'colaborador' })
      .returning()

    const equipe = await criarPasta(
      { nome: 'Operação', escopo: 'equipe' },
      empresa.id,
      dono.id,
    )
    const listaDoColaborador = await listarPastas(empresa.id, colaborador.id)
    expect(listaDoColaborador.map((pasta) => pasta.id)).toContain(equipe.id)

    await expect(
      criarPasta({ nome: 'Outra equipe', escopo: 'equipe' }, empresa.id, colaborador.id),
    ).rejects.toBeInstanceOf(SemPermissaoPasta)
    await expect(
      criarPasta({ nome: 'Subpasta', parentId: equipe.id }, empresa.id, colaborador.id),
    ).rejects.toBeInstanceOf(SemPermissaoPasta)
    await expect(
      renomearPasta(equipe.id, 'Invadida', empresa.id, colaborador.id),
    ).rejects.toBeInstanceOf(SemPermissaoPasta)

    const renomeada = await renomearPasta(equipe.id, 'Operação 2026', empresa.id, dono.id)
    expect(renomeada.nome).toBe('Operação 2026')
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

    await moverVisitaParaPasta(visita.id, pasta.id, empresa.id, usuario.id)
    const [atualizada] = await db.select().from(visitas)
    expect(atualizada.pastaId).toBe(pasta.id)

    await expect(excluirPasta(pasta.id, empresa.id, usuario.id)).rejects.toBeInstanceOf(PastaNaoVazia)
    await moverVisitaParaPasta(visita.id, null, empresa.id, usuario.id)
    await excluirPasta(pasta.id, empresa.id, usuario.id)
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

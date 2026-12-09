import { afterEach, describe, expect, it } from 'vitest'

import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, usuarios } from '../src/lib/db/schema'
import {
  AcaoExclusivaProprietario,
  atualizarMembro,
  listarMembros,
  MembroNaoEncontrado,
  SemPermissaoOrganizacao,
  UltimoProprietario,
} from '../src/lib/organizacao/service'

afterEach(() => setBancoAtivo(undefined))

async function cenario() {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Laudo Rápido' }).returning()
  const [dono] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa.id,
      email: 'dono@exemplo.com',
      nome: 'Dono',
      papel: 'proprietario',
      prioridade: 'alta',
      statusMembro: 'ativo',
    })
    .returning()
  const [admin] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa.id,
      email: 'admin@exemplo.com',
      nome: 'Admin',
      papel: 'admin',
      prioridade: 'media',
      statusMembro: 'ativo',
    })
    .returning()
  const [leitor] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa.id,
      email: 'leitor@exemplo.com',
      nome: 'Leitor',
      papel: 'leitor',
      prioridade: 'baixa',
      statusMembro: 'ativo',
    })
    .returning()
  return { empresa, dono, admin, leitor }
}

describe('organização e RBAC básico', () => {
  it('lista membros e atualiza prioridade/status', async () => {
    const { empresa, dono, admin } = await cenario()
    const membros = await listarMembros(empresa.id)
    expect(membros).toHaveLength(3)

    const atualizado = await atualizarMembro(admin.id, empresa.id, dono.id, {
      prioridade: 'alta',
      statusMembro: 'suspenso',
    })
    expect(atualizado.prioridade).toBe('alta')
    expect(atualizado.statusMembro).toBe('suspenso')
  })

  it('bloqueia quem não é proprietário/admin', async () => {
    const { empresa, leitor, admin } = await cenario()
    await expect(
      atualizarMembro(admin.id, empresa.id, leitor.id, { prioridade: 'alta' }),
    ).rejects.toBeInstanceOf(SemPermissaoOrganizacao)
  })

  it('impede remover o último proprietário ativo', async () => {
    const { empresa, dono } = await cenario()
    await expect(
      atualizarMembro(dono.id, empresa.id, dono.id, { papel: 'colaborador' }),
    ).rejects.toBeInstanceOf(UltimoProprietario)
  })

  it('reserva a propriedade ao proprietário e bloqueia promoção por admin', async () => {
    const { empresa, dono, admin, leitor } = await cenario()

    await expect(
      atualizarMembro(leitor.id, empresa.id, admin.id, { papel: 'proprietario' }),
    ).rejects.toBeInstanceOf(AcaoExclusivaProprietario)

    await expect(
      atualizarMembro(dono.id, empresa.id, admin.id, { prioridade: 'baixa' }),
    ).rejects.toBeInstanceOf(AcaoExclusivaProprietario)

    const promovido = await atualizarMembro(leitor.id, empresa.id, dono.id, {
      papel: 'proprietario',
    })
    expect(promovido.papel).toBe('proprietario')
  })

  it('não atualiza membro de outra empresa', async () => {
    const { empresa, dono, admin } = await cenario()
    const [outraEmpresa] = await db.insert(empresas).values({ nome: 'Outra' }).returning()
    const [outroDono] = await db
      .insert(usuarios)
      .values({
        empresaId: outraEmpresa.id,
        email: 'outro@exemplo.com',
        papel: 'proprietario',
        statusMembro: 'ativo',
      })
      .returning()

    await expect(
      atualizarMembro(admin.id, outraEmpresa.id, outroDono.id, { prioridade: 'alta' }),
    ).rejects.toBeInstanceOf(MembroNaoEncontrado)
  })
})

import { eq } from 'drizzle-orm'
import { afterEach, describe, expect, it } from 'vitest'

import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, usuarios, visitas } from '../src/lib/db/schema'
import {
  HistoricoBloqueado,
  listarHistorico,
  reverterParaVersao,
  VersaoNaoEncontrada,
} from '../src/lib/visita/historico'
import { atualizarVisita, criarVisita } from '../src/lib/visita/service'

afterEach(() => setBancoAtivo(undefined))

async function cenario() {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Histórico Ltda' }).returning()
  const [dono] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa.id,
      email: 'dono@historico.local',
      nome: 'Dono',
      papel: 'proprietario',
    })
    .returning()
  const visita = await criarVisita(
    {
      clientId: '11111111-1111-4111-8111-111111111111',
      dados: { cliente: 'Padaria', tipo: 'HVAC', observacoes: 'Original' },
      capturadoEm: new Date('2026-12-01T10:00:00Z'),
    },
    empresa.id,
    dono.id,
  )
  return { empresa, dono, visita }
}

describe('histórico de laudo', () => {
  it('registra a criação, cada edição e o autor', async () => {
    const { empresa, dono, visita } = await cenario()

    let versoes = await listarHistorico(visita.id, empresa.id)
    expect(versoes).toHaveLength(1)
    expect(versoes[0].autorId).toBe(dono.id)
    expect(versoes[0].autorNome).toBe('Dono')
    expect(versoes[0].dados.cliente).toBe('Padaria')

    await atualizarVisita(
      visita.id,
      empresa.id,
      { cliente: 'Padaria Nova', tipo: 'HVAC', observacoes: 'Editado' },
      dono.id,
    )

    versoes = await listarHistorico(visita.id, empresa.id)
    expect(versoes).toHaveLength(2)
    expect(versoes[0].dados.cliente).toBe('Padaria Nova')
    expect(versoes[1].dados.cliente).toBe('Padaria')
  })

  it('reverte o conteúdo para uma versão anterior e mantém o status atual', async () => {
    const { empresa, dono, visita } = await cenario()
    await atualizarVisita(
      visita.id,
      empresa.id,
      { cliente: 'Padaria Nova', tipo: 'HVAC', observacoes: 'Editado' },
      dono.id,
    )
    const versoes = await listarHistorico(visita.id, empresa.id)
    const original = versoes.find((versao) => versao.dados.cliente === 'Padaria')
    expect(original).toBeTruthy()

    const revertida = await reverterParaVersao(
      visita.id,
      original!.id,
      empresa.id,
      dono.id,
    )
    expect(revertida.dados.cliente).toBe('Padaria')
    expect(revertida.status).toBe('sincronizada')

    const depois = await listarHistorico(visita.id, empresa.id)
    expect(depois.length).toBe(3)
  })

  it('bloqueia reversão de laudo entregue', async () => {
    const { empresa, dono, visita } = await cenario()
    const versoes = await listarHistorico(visita.id, empresa.id)
    await db.update(visitas).set({ status: 'entregue' }).where(eq(visitas.id, visita.id))

    await expect(
      reverterParaVersao(visita.id, versoes[0].id, empresa.id, dono.id),
    ).rejects.toBeInstanceOf(HistoricoBloqueado)
  })

  it('não expõe histórico de outro tenant', async () => {
    const { empresa, dono, visita } = await cenario()
    const [outra] = await db.insert(empresas).values({ nome: 'Outra' }).returning()
    const versao = (await listarHistorico(visita.id, empresa.id))[0]

    await expect(listarHistorico(visita.id, outra.id)).resolves.toEqual([])
    await expect(
      reverterParaVersao(visita.id, versao.id, outra.id, dono.id),
    ).rejects.toBeInstanceOf(VersaoNaoEncontrada)
  })
})

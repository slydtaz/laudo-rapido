import { eq } from 'drizzle-orm'
import { afterEach, describe, expect, it } from 'vitest'
import {
  atualizarVisita,
  criarVisitaSchema,
  criarVisita,
  listarVisitas,
  ModeloNaoEncontrado,
  VisitaConcluida,
  VisitaNaoEncontrada,
} from '../src/lib/visita/service'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, modelosVisita, visitas } from '../src/lib/db/schema'

afterEach(() => setBancoAtivo(undefined))

const novaVisita = (clientId: string) => ({
  clientId,
  dados: { cliente: 'Padaria Central', tipo: 'HVAC', observacoes: 'Filtro trocado' },
  capturadoEm: new Date('2026-11-18T10:00:00Z'),
})

describe('domínio de visitas', () => {
  it('rejeita observação longa demais', () => {
    const result = criarVisitaSchema.safeParse({
      ...novaVisita('11111111-1111-4111-8111-111111111111'),
      dados: { cliente: 'Padaria Central', tipo: 'HVAC', observacoes: 'x'.repeat(2001) },
    })
    expect(result.success).toBe(false)
  })

  it('rejeita campo extra em dados', () => {
    const result = criarVisitaSchema.safeParse({
      ...novaVisita('11111111-1111-4111-8111-111111111111'),
      dados: { cliente: 'X', tipo: 'Y', observacoes: 'ok', assinatura: 'Paga' },
    })
    expect(result.success).toBe(false)
  })

  it('rejeita campos extras na raiz', () => {
    for (const campo of ['empresaId', 'status', 'plano']) {
      const result = criarVisitaSchema.safeParse({
        ...novaVisita('11111111-1111-4111-8111-111111111111'),
        [campo]: 'injetado',
      })
      expect(result.success, campo).toBe(false)
    }
  })

  it('aceita payload válido sem campos extras', () => {
    const result = criarVisitaSchema.safeParse(
      novaVisita('11111111-1111-4111-8111-111111111111'),
    )
    expect(result.success).toBe(true)
  })

  it('rejeita associar um modelo de outra empresa', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresaA] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
    const [empresaB] = await db.insert(empresas).values({ nome: 'Empresa B' }).returning()
    const [modeloB] = await db
      .insert(modelosVisita)
      .values({ empresaId: empresaB.id, nome: 'Modelo exclusivo B', campos: [] })
      .returning()

    await expect(
      criarVisita(
        { ...novaVisita('55555555-5555-4555-8555-555555555555'), modeloId: modeloB.id },
        empresaA.id,
      ),
    ).rejects.toBeInstanceOf(ModeloNaoEncontrado)

    expect(await db.select().from(visitas)).toHaveLength(0)
  })

  it('isola visitas por empresa', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresaA] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
    const [empresaB] = await db.insert(empresas).values({ nome: 'Empresa B' }).returning()
    const a = await criarVisita(novaVisita('33333333-3333-4333-8333-333333333333'), empresaA.id)
    const b = await criarVisita(novaVisita('44444444-4444-4444-8444-444444444444'), empresaB.id)
    const listaA = await listarVisitas(empresaA.id)
    expect(listaA.map((v) => v.clientId)).not.toContain(b.clientId)
    expect(a.status).toBe('sincronizada')
  })

  it('edita laudo sincronizado e bloqueia laudo entregue', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresa] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
    const visita = await criarVisita(
      novaVisita('66666666-6666-4666-8666-666666666666'),
      empresa.id,
    )

    const atualizada = await atualizarVisita(visita.id, empresa.id, {
      cliente: 'Padaria Atualizada',
      tipo: 'HVAC',
      observacoes: 'Filtro trocado e testado',
    })
    expect(atualizada.dados.cliente).toBe('Padaria Atualizada')

    await db.update(visitas).set({ status: 'entregue' }).where(eq(visitas.id, visita.id))
    await expect(
      atualizarVisita(visita.id, empresa.id, {
        cliente: 'Outro',
        tipo: 'HVAC',
        observacoes: 'não deve salvar',
      }),
    ).rejects.toBeInstanceOf(VisitaConcluida)
  })

  it('não edita laudo de outra empresa', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresaA] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
    const [empresaB] = await db.insert(empresas).values({ nome: 'Empresa B' }).returning()
    const visita = await criarVisita(
      novaVisita('77777777-7777-4777-8777-777777777777'),
      empresaA.id,
    )

    await expect(
      atualizarVisita(visita.id, empresaB.id, {
        cliente: 'Invasão',
        tipo: 'HVAC',
        observacoes: 'não deve salvar',
      }),
    ).rejects.toBeInstanceOf(VisitaNaoEncontrada)
  })
})

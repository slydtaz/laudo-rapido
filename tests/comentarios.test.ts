import { afterEach, describe, expect, it } from 'vitest'

import {
  ComentarioInvalido,
  criarComentario,
  listarComentarios,
  VisitaDoComentarioNaoEncontrada,
} from '../src/lib/comentarios/service'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, usuarios } from '../src/lib/db/schema'
import { criarVisita } from '../src/lib/visita/service'

afterEach(() => setBancoAtivo(undefined))

async function cenario() {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Laudo Rápido' }).returning()
  const [autor] = await db
    .insert(usuarios)
    .values({ empresaId: empresa.id, email: 'preview@laudorapido.dev', nome: 'Revisão' })
    .returning()
  const visita = await criarVisita(
    {
      clientId: '88888888-8888-4888-8888-888888888888',
      dados: { cliente: 'Padaria', tipo: 'HVAC', observacoes: 'ok' },
      capturadoEm: new Date('2026-12-03T10:00:00Z'),
    },
    empresa.id,
  )
  return { empresa, autor, visita }
}

describe('comentários de laudos', () => {
  it('cria e lista comentários em ordem', async () => {
    const { empresa, autor, visita } = await cenario()
    await criarComentario(visita.id, empresa.id, autor.id, 'Primeiro')
    await criarComentario(visita.id, empresa.id, autor.id, 'Segundo')

    const lista = await listarComentarios(visita.id, empresa.id)
    expect(lista.map((item) => item.corpo)).toEqual(['Primeiro', 'Segundo'])
    expect(lista[0].autorNome).toBe('Revisão')
  })

  it('rejeita comentário vazio ou longo demais', async () => {
    const { empresa, autor, visita } = await cenario()
    await expect(
      criarComentario(visita.id, empresa.id, autor.id, '   '),
    ).rejects.toBeInstanceOf(ComentarioInvalido)
    await expect(
      criarComentario(visita.id, empresa.id, autor.id, 'x'.repeat(2001)),
    ).rejects.toBeInstanceOf(ComentarioInvalido)
  })

  it('não comenta em laudo de outra empresa', async () => {
    const { autor, visita } = await cenario()
    const [outraEmpresa] = await db.insert(empresas).values({ nome: 'Outra' }).returning()
    await expect(
      criarComentario(visita.id, outraEmpresa.id, autor.id, 'Invasão'),
    ).rejects.toBeInstanceOf(VisitaDoComentarioNaoEncontrada)
  })

  it('não duplica comentário reenviado com o mesmo clientId', async () => {
    const { empresa, autor, visita } = await cenario()
    const clientId = '77777777-7777-4777-8777-777777777777'
    const primeiro = await criarComentario(visita.id, empresa.id, autor.id, 'Fila', clientId)
    const segundo = await criarComentario(visita.id, empresa.id, autor.id, 'Fila', clientId)
    const lista = await listarComentarios(visita.id, empresa.id)

    expect(segundo.id).toBe(primeiro.id)
    expect(lista).toHaveLength(1)
  })

  it('escopa a idempotência por visita, não só por empresa', async () => {
    const { empresa, autor, visita } = await cenario()
    const outra = await criarVisita(
      {
        clientId: '99999999-9999-4999-8999-999999999999',
        dados: { cliente: 'Outra', tipo: 'Elétrica', observacoes: 'ok' },
        capturadoEm: new Date('2026-12-03T11:00:00Z'),
      },
      empresa.id,
    )
    const clientId = '66666666-6666-4666-8666-666666666666'
    const primeiro = await criarComentario(visita.id, empresa.id, autor.id, 'Laudo A', clientId)
    const segundo = await criarComentario(outra.id, empresa.id, autor.id, 'Laudo B', clientId)

    expect(segundo.id).not.toBe(primeiro.id)
    expect(segundo.corpo).toBe('Laudo B')
  })
})

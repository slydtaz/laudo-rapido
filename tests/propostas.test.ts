import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import {
  empresas,
  eventosOrganizacao,
  membrosOrganizacao,
  pastas,
  propostas,
  usuarios,
  visitas,
} from '../src/lib/db/schema'
import { SemPermissaoOrganizacao } from '../src/lib/organizacao/service'
import {
  aprovarProposta,
  cancelarProposta,
  criarProposta,
  listarPropostas,
  PropostaInvalida,
  PropostaNaoEncontrada,
  rejeitarProposta,
  VisitaConcluida,
} from '../src/lib/propostas/service'
import { criarVisita } from '../src/lib/visita/service'

let empresaId = ''
let donoId = ''
let colaboradorId = ''
let leitorId = ''
let pastaId = ''
let visitaId = ''

async function criarUsuario(email: string, papel: 'proprietario' | 'colaborador' | 'leitor') {
  const [usuario] = await db
    .insert(usuarios)
    .values({ empresaId, email, nome: email, papel, statusMembro: 'ativo' })
    .returning()
  await db.insert(membrosOrganizacao).values({
    empresaId,
    usuarioId: usuario.id,
    papel,
    statusMembro: 'ativo',
  })
  return usuario.id
}

beforeEach(async () => {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Org Propostas' }).returning()
  empresaId = empresa.id
  donoId = await criarUsuario('dono@propostas.local', 'proprietario')
  colaboradorId = await criarUsuario('colab@propostas.local', 'colaborador')
  leitorId = await criarUsuario('leitor@propostas.local', 'leitor')

  const [pasta] = await db
    .insert(pastas)
    .values({ empresaId, nome: 'Equipe', escopo: 'equipe' })
    .returning()
  pastaId = pasta.id

  const visita = await criarVisita(
    {
      clientId: '11111111-1111-4111-8111-111111111111',
      dados: { cliente: 'Padaria', tipo: 'HVAC', observacoes: 'Filtro' },
      capturadoEm: new Date('2026-12-01T10:00:00Z'),
    },
    empresaId,
    colaboradorId,
  )
  visitaId = visita.id
})

afterEach(() => setBancoAtivo(undefined))

describe('propostas de mudança', () => {
  it('cria proposta de laudo, lista por autor/gestor e aprova', async () => {
    const proposta = await criarProposta(empresaId, colaboradorId, {
      tipo: 'criar_laudo',
      pastaId,
      dados: { cliente: 'Mercado', tipo: 'Elétrica', observacoes: 'Quadro novo' },
      observacao: 'Cliente pediu urgência',
    })
    expect(proposta.status).toBe('pendente')
    expect(proposta.autorNome).toBe('colab@propostas.local')

    const doAutor = await listarPropostas(empresaId, colaboradorId)
    expect(doAutor).toHaveLength(1)
    const doLeitor = await listarPropostas(empresaId, leitorId)
    expect(doLeitor).toHaveLength(0)
    const doGestor = await listarPropostas(empresaId, donoId)
    expect(doGestor).toHaveLength(1)

    const aprovada = await aprovarProposta(proposta.id, empresaId, donoId)
    expect(aprovada.visitaId).toBeTruthy()

    const [visita] = await db
      .select()
      .from(visitas)
      .where(eq(visitas.id, aprovada.visitaId))
    expect(visita.dados.cliente).toBe('Mercado')
    expect(visita.pastaId).toBe(pastaId)
    expect(visita.criadoPor).toBe(colaboradorId)

    const [linha] = await db.select().from(propostas).where(eq(propostas.id, proposta.id))
    expect(linha.status).toBe('aprovada')

    const eventos = await db.select().from(eventosOrganizacao)
    expect(eventos.some((evento) => evento.tipo === 'proposta.aprovada')).toBe(true)
  })

  it('aprova alteração de laudo e registra nova versão', async () => {
    const proposta = await criarProposta(empresaId, colaboradorId, {
      tipo: 'editar_laudo',
      visitaId,
      dados: { cliente: 'Padaria', tipo: 'HVAC', observacoes: 'Filtro trocado e testado' },
    })

    await aprovarProposta(proposta.id, empresaId, donoId)

    const [visita] = await db.select().from(visitas).where(eq(visitas.id, visitaId))
    expect(visita.dados.observacoes).toBe('Filtro trocado e testado')
  })

  it('permite que leitor proponha e um gestor aprove a criação', async () => {
    const proposta = await criarProposta(empresaId, leitorId, {
      tipo: 'criar_laudo',
      dados: { cliente: 'Escola', tipo: 'Inspeção', observacoes: 'Telhado' },
    })

    const aprovada = await aprovarProposta(proposta.id, empresaId, donoId)
    const [visita] = await db
      .select()
      .from(visitas)
      .where(eq(visitas.id, aprovada.visitaId))
    expect(visita.dados.cliente).toBe('Escola')
  })

  it('bloqueia aprovação por quem não é gestor', async () => {
    const proposta = await criarProposta(empresaId, colaboradorId, {
      tipo: 'criar_laudo',
      dados: { cliente: 'Loja', tipo: 'HVAC', observacoes: 'Split' },
    })

    await expect(
      aprovarProposta(proposta.id, empresaId, colaboradorId),
    ).rejects.toBeInstanceOf(SemPermissaoOrganizacao)
  })

  it('rejeita, cancela e impede aprovação repetida', async () => {
    const paraRejeitar = await criarProposta(empresaId, colaboradorId, {
      tipo: 'criar_laudo',
      dados: { cliente: 'A', tipo: 'HVAC', observacoes: 'A' },
    })
    await rejeitarProposta(paraRejeitar.id, empresaId, donoId, 'Faltou foto')
    const [rejeitada] = await db
      .select()
      .from(propostas)
      .where(eq(propostas.id, paraRejeitar.id))
    expect(rejeitada.status).toBe('rejeitada')
    expect(rejeitada.motivoRejeicao).toBe('Faltou foto')

    const paraCancelar = await criarProposta(empresaId, colaboradorId, {
      tipo: 'criar_laudo',
      dados: { cliente: 'B', tipo: 'HVAC', observacoes: 'B' },
    })
    await cancelarProposta(paraCancelar.id, empresaId, colaboradorId)
    const [cancelada] = await db
      .select()
      .from(propostas)
      .where(eq(propostas.id, paraCancelar.id))
    expect(cancelada.status).toBe('cancelada')

    const paraAprovar = await criarProposta(empresaId, colaboradorId, {
      tipo: 'criar_laudo',
      dados: { cliente: 'C', tipo: 'HVAC', observacoes: 'C' },
    })
    await aprovarProposta(paraAprovar.id, empresaId, donoId)
    await expect(
      aprovarProposta(paraAprovar.id, empresaId, donoId),
    ).rejects.toBeInstanceOf(PropostaNaoEncontrada)
  })

  it('bloqueia proposta em pasta pessoal de outra pessoa', async () => {
    const [pastaPessoal] = await db
      .insert(pastas)
      .values({
        empresaId,
        nome: 'Pessoal do dono',
        escopo: 'pessoal',
        proprietarioId: donoId,
      })
      .returning()

    await expect(
      criarProposta(empresaId, colaboradorId, {
        tipo: 'criar_laudo',
        pastaId: pastaPessoal.id,
        dados: { cliente: 'X', tipo: 'Y', observacoes: 'Z' },
      }),
    ).rejects.toBeInstanceOf(PropostaInvalida)
  })

  it('recusa aprovar alteração de laudo entregue e mantém a proposta pendente', async () => {
    await db.update(visitas).set({ status: 'entregue' }).where(eq(visitas.id, visitaId))
    const proposta = await criarProposta(empresaId, colaboradorId, {
      tipo: 'editar_laudo',
      visitaId,
      dados: { cliente: 'Padaria', tipo: 'HVAC', observacoes: 'Tentativa' },
    })

    await expect(
      aprovarProposta(proposta.id, empresaId, donoId),
    ).rejects.toBeInstanceOf(VisitaConcluida)

    const [linha] = await db.select().from(propostas).where(eq(propostas.id, proposta.id))
    expect(linha.status).toBe('pendente')
  })
})

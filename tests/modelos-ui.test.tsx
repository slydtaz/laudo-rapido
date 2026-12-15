// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const routerMocks = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => routerMocks,
  usePathname: () => '/modelos',
}))

import ModeloEditor from '@/components/ModeloEditor'
import ModelosLista from '@/components/ModelosLista'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('biblioteca de modelos (UI)', () => {
  it('lista modelos salvos, compartilha por link, edita e exclui', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET'
      if (url === '/api/v1/modelos' && metodo === 'GET') {
        return Promise.resolve(
          Response.json({
            modelos: [
              {
                id: 'm1',
                nome: 'Modelo X',
                campos: [
                  { id: 1, rotulo: 'Cliente', tipo: 'Texto curto', obrigatorio: true },
                  { id: 2, rotulo: 'Data', tipo: 'Data e hora', obrigatorio: false },
                ],
              },
            ],
            prontos: [
              {
                id: 'p1',
                nome: 'Pronto Y',
                categoria: 'Técnico',
                descricao: 'Modelo pronto de teste.',
                campos: [{ id: 1, rotulo: 'Campo', tipo: 'Texto curto', obrigatorio: true }],
              },
            ],
          }),
        )
      }
      if (url === '/api/v1/modelos/m1/compartilhar' && metodo === 'POST') {
        return Promise.resolve(Response.json({ ok: true, token: 'tok123', caminho: '/m/tok123' }))
      }
      if (url === '/api/v1/modelos/m1' && metodo === 'DELETE') {
        return Promise.resolve(Response.json({ ok: true }))
      }
      if (url === '/api/v1/modelos' && metodo === 'POST') {
        const corpo = JSON.parse(String(init?.body)) as { nome: string; campos: unknown[] }
        return Promise.resolve(
          Response.json(
            { modelo: { id: 'm2', nome: corpo.nome, campos: corpo.campos } },
            { status: 201 },
          ),
        )
      }
      return Promise.resolve(Response.json({ erro: 'rota inesperada' }, { status: 404 }))
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('confirm', vi.fn(() => true))

    render(<ModelosLista />)

    expect(await screen.findByText('Modelo X')).toBeTruthy()
    expect(screen.getByText('Pronto Y')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Editar' }).getAttribute('href')).toBe(
      '/modelos/m1/editar',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }))
    expect(await screen.findByText(/\/m\/tok123/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Salvar Pronto Y na minha conta/ }))
    expect(await screen.findByText(/Modelo "Pronto Y" salvo/)).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/modelos',
      expect.objectContaining({ method: 'POST' }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Excluir Modelo X' }))
    await waitFor(() => expect(screen.queryByText('Modelo X')).toBeNull())
  })

  it('construtor técnico: metadados, tipo seleção, opções, configurações avançadas, duplicar e reordenar', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(Response.json({ modelo: { id: 'm9' } }, { status: 201 })))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<ModeloEditor />)

    fireEvent.change(screen.getByLabelText('Nome do modelo'), {
      target: { value: 'Laudo técnico avançado' },
    })
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'Técnico' } })
    fireEvent.change(screen.getByLabelText('Descrição (opcional)'), {
      target: { value: 'Modelo com validações e campos técnicos.' },
    })

    expect(container.querySelector('#builder-width-1')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Adicionar campo/ }))
    const campoId = 4
    const inputLabel = document.getElementById(`builder-field-${campoId}`) as HTMLInputElement
    fireEvent.change(inputLabel, { target: { value: 'Risco' } })
    const selectTipo = document.getElementById(`builder-type-${campoId}`) as HTMLSelectElement
    fireEvent.change(selectTipo, { target: { value: 'Seleção' } })

    const opcoes = document.getElementById(`builder-options-${campoId}`) as HTMLTextAreaElement
    fireEvent.change(opcoes, { target: { value: 'Baixo, Alto' } })
    fireEvent.change(document.getElementById(`builder-help-${campoId}`)!, {
      target: { value: 'Classifique o risco principal.' },
    })
    fireEvent.change(document.getElementById(`builder-placeholder-${campoId}`)!, {
      target: { value: 'Escolha uma opção' },
    })
    fireEvent.change(document.getElementById(`builder-default-${campoId}`)!, {
      target: { value: 'Baixo' },
    })
    fireEvent.change(document.getElementById(`builder-width-${campoId}`)!, {
      target: { value: 'inteira' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Duplicar Risco' }))
    expect(document.getElementById('builder-field-5')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mover Risco para cima' }))

    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/v1/modelos')
    expect(init.method).toBe('POST')
    const corpo = JSON.parse(String(init.body)) as {
      nome: string
      descricao: string
      categoria: string
      campos: Array<{
        id: number
        rotulo: string
        tipo: string
        opcoes?: string[]
        dica?: string
        placeholder?: string
        valorPadrao?: string
        largura?: string
      }>
    }
    expect(corpo.nome).toBe('Laudo técnico avançado')
    expect(corpo.descricao).toBe('Modelo com validações e campos técnicos.')
    expect(corpo.categoria).toBe('Técnico')
    const risco = corpo.campos.find((campo) => campo.id === 4 && campo.rotulo === 'Risco')
    expect(risco).toMatchObject({
      tipo: 'Seleção',
      opcoes: ['Baixo', 'Alto'],
      dica: 'Classifique o risco principal.',
      placeholder: 'Escolha uma opção',
      valorPadrao: 'Baixo',
      largura: 'inteira',
    })
    expect(corpo.campos.some((campo) => campo.rotulo === 'Risco (cópia)')).toBe(true)
    const indiceRisco = corpo.campos.findIndex((campo) => campo.id === 4)
    const indiceTerceiro = corpo.campos.findIndex((campo) => campo.id === 3)
    expect(indiceRisco).toBeLessThan(indiceTerceiro)
  })

  it('edita um modelo existente com campos de seleção e envia PATCH', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET'
      if (url === '/api/v1/modelos/m1' && metodo === 'GET') {
        return Promise.resolve(
          Response.json({
            modelo: {
              id: 'm1',
              nome: 'Modelo Editável',
              campos: [
                { id: 1, rotulo: 'Cliente', tipo: 'Texto curto', obrigatorio: true },
                { id: 2, rotulo: 'Risco', tipo: 'Seleção', obrigatorio: false, opcoes: ['Baixo', 'Alto'] },
              ],
            },
          }),
        )
      }
      if (url === '/api/v1/modelos/m1' && metodo === 'PATCH') {
        return Promise.resolve(Response.json({ modelo: { id: 'm1' } }))
      }
      return Promise.resolve(Response.json({ erro: 'rota inesperada' }, { status: 404 }))
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<ModeloEditor modeloId="m1" />)

    const nome = (await screen.findByLabelText('Nome do modelo')) as HTMLInputElement
    expect(nome.value).toBe('Modelo Editável')
    expect((screen.getByLabelText('Opções (separadas por vírgula)') as HTMLInputElement).value).toBe(
      'Baixo, Alto',
    )

    fireEvent.change(nome, { target: { value: 'Modelo Editado' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(routerMocks.push).toHaveBeenCalledWith('/modelos'))
    const chamada = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(chamada?.[0]).toBe('/api/v1/modelos/m1')
    const corpo = JSON.parse(String(chamada?.[1]?.body)) as {
      nome: string
      campos: Array<{ rotulo: string; tipo: string; opcoes?: string[] }>
    }
    expect(corpo.nome).toBe('Modelo Editado')
    expect(corpo.campos[1]).toMatchObject({ rotulo: 'Risco', tipo: 'Seleção', opcoes: ['Baixo', 'Alto'] })
  })

  it('no plano Gratuito mostra só os prontos e bloqueia criação de modelo', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        Response.json({
          modelos: [],
          prontos: [
            {
              id: 'p1',
              nome: 'Pronto Y',
              categoria: 'Técnico',
              descricao: 'Modelo pronto de teste.',
              campos: [{ id: 1, rotulo: 'Campo', tipo: 'Texto curto', obrigatorio: true }],
            },
          ],
          podePersonalizar: false,
          totalPersonalizados: 1,
          plano: 'gratuito',
        }),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    render(<ModelosLista />)

    expect(await screen.findByText('Modelos personalizados nos planos pagos')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Criar modelo/ })).toBeNull()
    expect(screen.getByText('Pronto Y')).toBeTruthy()
    const usar = screen.getByRole('link', { name: /Usar Pronto Y em um novo laudo/ })
    expect(usar.getAttribute('href')).toBe('/visitas/nova?modelo=pronto%3Ap1')
  })
})

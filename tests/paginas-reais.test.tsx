// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const routerMocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => routerMocks,
  usePathname: () => '/laudos/novo',
}))

import CompartilhadosLista from '../src/components/CompartilhadosLista'
import ContaExclusao from '../src/components/ContaExclusao'
import ContaSeguranca from '../src/components/ContaSeguranca'
import LaudoAnexos from '../src/components/LaudoAnexos'
import LaudoCompartilhar from '../src/components/LaudoCompartilhar'
import LaudoDetalhe from '../src/components/LaudoDetalhe'
import ModeloEditor from '../src/components/ModeloEditor'
import ModelosLista from '../src/components/ModelosLista'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('modelos reais', () => {
  it('lista modelos salvos pela API e aponta para o editor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          Response.json({
            modelos: [
              {
                id: 'modelo-1',
                nome: 'Modelo Real',
                campos: [
                  { tipo: 'Texto curto', rotulo: 'Cliente' },
                  { tipo: 'Assinatura', rotulo: 'Assinatura' },
                ],
              },
            ],
          }),
        ),
      ),
    )
    render(<ModelosLista />)
    expect(await screen.findByText('Modelo Real')).toBeTruthy()
    expect(screen.getByText(/2 campo\(s\)/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Criar modelo/ }).getAttribute('href')).toBe(
      '/modelos/novo',
    )
  })

  it('salva o modelo criado e as seções via POST /api/v1/modelos', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(Response.json({ modelo: { id: 'm1' } }, { status: 201 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    render(<ModeloEditor />)

    fireEvent.change(screen.getByLabelText('Nome do modelo'), {
      target: { value: 'Checklist HVAC' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Adicionar seção/ }))
    fireEvent.click(screen.getByRole('button', { name: /Adicionar campo/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/v1/modelos')
    expect(init.method).toBe('POST')
    const corpo = JSON.parse(String(init.body)) as {
      nome: string
      campos: Array<{ tipo: string; rotulo: string }>
    }
    expect(corpo.nome).toBe('Checklist HVAC')
    expect(corpo.campos.some((campo) => campo.tipo === 'secao')).toBe(true)
    expect(corpo.campos.filter((campo) => campo.tipo === 'Texto curto').length).toBeGreaterThanOrEqual(2)
    expect(routerMocks.push).toHaveBeenCalledWith('/modelos')
  })
})

describe('compartilhados reais', () => {
  it('alterna entre recebidos e enviados usando os dados da API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          Response.json({
            recebidos: [
              {
                visitaId: 'v1',
                titulo: 'Padaria Central',
                tipo: 'Visita',
                status: 'entregue',
                token: null,
                nivel: 'leitura',
                dono: 'Ana',
                compartilhadoEm: '2026-12-14T12:00:00.000Z',
              },
            ],
            enviados: [
              {
                visitaId: 'v2',
                titulo: 'Loja Nova',
                tipo: 'Inspeção',
                status: 'sincronizada',
                token: null,
                permissoes: [
                  { nome: 'Bruno', email: 'bruno@empresa.com', nivel: 'edicao', criadoEm: null },
                ],
                compartilhadoEm: null,
              },
            ],
          }),
        ),
      ),
    )
    render(<CompartilhadosLista />)
    expect(await screen.findByText('Padaria Central')).toBeTruthy()
    expect(screen.getByText(/compartilhado por Ana/)).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Compartilhados por mim' }))
    expect(screen.getByText('Loja Nova')).toBeTruthy()
    expect(screen.getByText(/bruno@empresa.com/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Gerenciar/ }).getAttribute('href')).toBe(
      '/laudos/v2/compartilhar',
    )
  })
})

describe('laudo real: leitura, compartilhamento e anexos', () => {
  it('mostra dados reais do laudo e link real para exportar PDF', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          Response.json({
            visita: {
              id: 'v1',
              status: 'sincronizada',
              token: 'tok123',
              dados: { cliente: 'Padaria Central', tipo: 'Visita', observacoes: 'Filtro trocado' },
              capturadoEm: '2026-12-14T12:00:00.000Z',
              criadoEm: '2026-12-14T12:05:00.000Z',
            },
            fotos: [],
            temAssinatura: true,
          }),
        ),
      ),
    )
    render(<LaudoDetalhe id="v1" />)
    expect(await screen.findByRole('heading', { name: 'Padaria Central' })).toBeTruthy()
    expect(screen.getByText('Filtro trocado')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Exportar PDF/ }).getAttribute('href')).toBe(
      '/api/v1/visitas/v1/pdf',
    )
    expect(screen.getByRole('link', { name: /Abrir link público/ }).getAttribute('href')).toBe(
      '/o/tok123',
    )
  })

  it('concede e remove permissões reais de compartilhamento', async () => {
    const chamadas: Array<{ url: string; metodo: string; corpo?: unknown }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const metodo = init?.method ?? 'GET'
        chamadas.push({
          url,
          metodo,
          corpo: init?.body ? JSON.parse(String(init.body)) : undefined,
        })
        if (url === '/api/v1/visitas/v1') {
          return Promise.resolve(Response.json({ visita: { id: 'v1', dados: { cliente: 'Padaria' } } }))
        }
        if (url === '/api/v1/visitas/v1/permissoes' && metodo === 'GET') {
          return Promise.resolve(
            Response.json({
              permissoes: [
                {
                  usuarioId: 'u2',
                  nome: 'Bruno',
                  email: 'bruno@empresa.com',
                  nivel: 'leitura',
                  criadoEm: '2026-12-14T12:00:00.000Z',
                },
              ],
            }),
          )
        }
        if (url === '/api/v1/visitas/v1/permissoes' && metodo === 'POST') {
          return Promise.resolve(
            Response.json(
              {
                permissao: {
                  usuarioId: 'u3',
                  nome: 'Carla',
                  email: 'carla@empresa.com',
                  nivel: 'leitura',
                  criadoEm: '2026-12-14T13:00:00.000Z',
                },
              },
              { status: 201 },
            ),
          )
        }
        if (url === '/api/v1/visitas/v1/permissoes/u2' && metodo === 'DELETE') {
          return Promise.resolve(Response.json({ ok: true }))
        }
        if (url === '/api/v1/organizacao/membros') {
          return Promise.resolve(
            Response.json({
              membros: [
                { id: 'u1', nome: 'Revisão', email: 'preview@laudorapido.dev', papel: 'proprietario', statusMembro: 'ativo' },
                { id: 'u2', nome: 'Bruno', email: 'bruno@empresa.com', papel: 'colaborador', statusMembro: 'ativo' },
                { id: 'u3', nome: 'Carla', email: 'carla@empresa.com', papel: 'colaborador', statusMembro: 'ativo' },
              ],
            }),
          )
        }
        if (url === '/api/v1/conta') {
          return Promise.resolve(Response.json({ email: 'preview@laudorapido.dev' }))
        }
        return Promise.resolve(Response.json({ erro: 'rota inesperada' }, { status: 404 }))
      }),
    )

    render(<LaudoCompartilhar visitaId="v1" />)
    expect(await screen.findByText('bruno@empresa.com', { exact: false })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Remover' }))
    await waitFor(() =>
      expect(chamadas.some((c) => c.url === '/api/v1/visitas/v1/permissoes/u2' && c.metodo === 'DELETE')).toBe(true),
    )

    const seletor = (await screen.findByLabelText('Membro da organização')) as HTMLSelectElement
    expect(Array.from(seletor.options).map((o) => o.value)).toContain('u3')
    fireEvent.change(seletor, { target: { value: 'u3' } })
    fireEvent.click(screen.getByRole('button', { name: /Conceder acesso/ }))
    await waitFor(() =>
      expect(
        chamadas.some(
          (c) =>
            c.url === '/api/v1/visitas/v1/permissoes' &&
            c.metodo === 'POST' &&
            (c.corpo as { usuarioId?: string }).usuarioId === 'u3',
        ),
      ).toBe(true),
    )
    expect(await screen.findByText(/Acesso concedido para carla@empresa.com/)).toBeTruthy()
  })

  it('lista laudos reais para escolher onde anexar fotos', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          Response.json({
            visitas: [
              {
                id: 'v1',
                status: 'sincronizada',
                dados: { cliente: 'Padaria Central', tipo: 'Visita' },
                capturadoEm: '2026-12-14T12:00:00.000Z',
              },
            ],
          }),
        ),
      ),
    )
    render(<LaudoAnexos visitaId={null} />)
    expect(await screen.findByText('Padaria Central')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Gerenciar anexos/ }).getAttribute('href')).toBe(
      '/laudos/anexos?visita=v1',
    )
  })
})

describe('segurança e exclusão reais da conta', () => {
  it('lista sessões reais e encerra as outras sessões', async () => {
    const chamadas: Array<{ url: string; metodo: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const metodo = init?.method ?? 'GET'
        chamadas.push({ url, metodo })
        if (url === '/api/v1/conta') {
          return Promise.resolve(
            Response.json({
              nome: 'Revisão',
              email: 'preview@laudorapido.dev',
              verificado: true,
              provedor: 'senha',
              criadoEm: '2026-12-02T00:00:00.000Z',
            }),
          )
        }
        if (url === '/api/v1/conta/sessoes' && metodo === 'GET') {
          return Promise.resolve(
            Response.json({
              sessoes: [
                {
                  id: 'atual1234567890',
                  atual: true,
                  organizacaoAtual: true,
                  criadoEm: '2026-12-14T12:00:00.000Z',
                  expiraEm: '2026-12-21T12:00:00.000Z',
                },
                {
                  id: 'outra1234567890',
                  atual: false,
                  organizacaoAtual: true,
                  criadoEm: '2026-12-13T12:00:00.000Z',
                  expiraEm: '2026-12-20T12:00:00.000Z',
                },
              ],
            }),
          )
        }
        if (url === '/api/v1/conta/sessoes' && metodo === 'DELETE') {
          return Promise.resolve(Response.json({ ok: true, encerradas: 1 }))
        }
        return Promise.resolve(Response.json({}))
      }),
    )
    render(<ContaSeguranca screen="devices" />)
    expect(await screen.findByText('Navegador atual')).toBeTruthy()
    expect(screen.getByText('Outra sessão autenticada')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar outras sessões' }))
    await waitFor(() =>
      expect(chamadas.some((c) => c.url === '/api/v1/conta/sessoes' && c.metodo === 'DELETE')).toBe(true),
    )
    expect(await screen.findByText(/1 sessão\(ões\) encerrada/)).toBeTruthy()
  })

  it('exporta os dados em link real e registra o pedido de exclusão com protocolo', async () => {
    const chamadas: Array<{ url: string; metodo: string; corpo?: unknown }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const metodo = init?.method ?? 'GET'
        chamadas.push({
          url,
          metodo,
          corpo: init?.body ? JSON.parse(String(init.body)) : undefined,
        })
        if (url === '/api/v1/conta/exclusao' && metodo === 'GET') {
          return Promise.resolve(
            Response.json({
              conta: {
                nome: 'Revisão',
                email: 'preview@laudorapido.dev',
                provedor: 'senha',
                emailVerificado: true,
                criadoEm: '2026-12-02T00:00:00.000Z',
                temSenha: true,
              },
              resumo: {
                laudos: 2,
                organizacoes: [
                  {
                    id: 'o1',
                    nome: 'Preview',
                    papel: 'proprietario',
                    membrosAtivos: 1,
                    proprietariosAtivos: 1,
                    bloqueiaExclusao: false,
                    motivo: null,
                  },
                ],
                podeExcluir: true,
              },
            }),
          )
        }
        if (url === '/api/v1/conta/exclusao' && metodo === 'POST') {
          return Promise.resolve(
            Response.json({ ok: true, protocolo: 'proto-abc', emailStatus: 'enviado' }, { status: 201 }),
          )
        }
        return Promise.resolve(Response.json({}))
      }),
    )

    const revisao = render(<ContaExclusao screen="review" />)
    const exportar = await screen.findByRole('link', { name: /Exportar meus dados/ })
    expect(exportar.getAttribute('href')).toBe('/api/v1/conta/exportar')
    expect(exportar.hasAttribute('download')).toBe(true)
    revisao.unmount()

    render(<ContaExclusao screen="confirm" />)
    fireEvent.change(await screen.findByLabelText('Senha atual'), {
      target: { value: 'SenhaForte123' },
    })
    fireEvent.change(screen.getByLabelText(/Digite EXCLUIR/), {
      target: { value: 'EXCLUIR' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar exclusão' }))
    expect(await screen.findByText('Solicitação registrada')).toBeTruthy()
    expect(screen.getByText(/proto-abc/)).toBeTruthy()
    const post = chamadas.find((c) => c.url === '/api/v1/conta/exclusao' && c.metodo === 'POST')
    expect(post?.corpo).toEqual({ confirmar: 'EXCLUIR', senha: 'SenhaForte123' })
  })
})

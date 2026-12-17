// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/app/admin/acoes', () => ({
  bloquearIp: vi.fn(),
  bloquearIpAuditoria: vi.fn(),
  desbloquearIp: vi.fn(),
  atualizarRelato: vi.fn(),
}))

import AdminShell from '../src/components/admin/AdminShell'
import AtividadeChart, { type DiaAtividade } from '../src/components/admin/AtividadeChart'
import AuditoriaPanel, { type EventoAuditoria } from '../src/components/admin/AuditoriaPanel'
import BloqueiosPanel, { type BloqueioLinha } from '../src/components/admin/BloqueiosPanel'
import RelatosPanel, { type RelatoLinha } from '../src/components/admin/RelatosPanel'

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

const ABAS = [
  { id: 'visao', rotulo: 'Visão geral' },
  { id: 'ips', rotulo: 'Tráfego e IPs' },
] as const

describe('AdminShell', () => {
  it('troca de aba no cliente sem navegar e atualiza a URL', () => {
    window.history.replaceState(null, '', '/admin?aba=visao&q=antigo')
    render(
      <AdminShell
        abas={ABAS}
        inicial="visao"
        marca={<span>marca</span>}
        rodape={null}
        topo={<h1>Painel</h1>}
        paineis={{ visao: <p>conteúdo visão</p>, ips: <p>conteúdo ips</p> }}
      />,
    )

    const paineis = document.querySelectorAll('.admin-painel')
    expect(paineis).toHaveLength(2)
    expect((paineis[0] as HTMLElement).hidden).toBe(false)
    expect((paineis[1] as HTMLElement).hidden).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Tráfego e IPs' }))

    expect((paineis[0] as HTMLElement).hidden).toBe(true)
    expect((paineis[1] as HTMLElement).hidden).toBe(false)
    expect(new URLSearchParams(window.location.search).get('aba')).toBe('ips')
    expect(new URLSearchParams(window.location.search).get('q')).toBeNull()
    expect(screen.getByRole('button', { name: 'Tráfego e IPs' }).getAttribute('aria-current')).toBe('page')
  })
})

describe('AtividadeChart', () => {
  const serie: DiaAtividade[] = Array.from({ length: 30 }, (_, indice) => ({
    rotulo: `${indice + 1}/12`,
    visitas: indice,
    assinaturas: indice % 2,
  }))

  it('troca 7d/14d/30d no cliente sem recarregar a página', () => {
    render(<AtividadeChart serie={serie} periodoInicial={14} />)

    expect(screen.getByRole('heading', { name: 'Atividade nos últimos 14 dias' })).toBeTruthy()
    expect(document.querySelectorAll('.admin-chart-col')).toHaveLength(14)

    fireEvent.click(screen.getByRole('button', { name: '7d' }))
    expect(screen.getByRole('heading', { name: 'Atividade nos últimos 7 dias' })).toBeTruthy()
    expect(document.querySelectorAll('.admin-chart-col')).toHaveLength(7)
    expect(new URLSearchParams(window.location.search).get('periodo')).toBe('7')

    fireEvent.click(screen.getByRole('button', { name: '30d' }))
    expect(screen.getByRole('heading', { name: 'Atividade nos últimos 30 dias' })).toBeTruthy()
    expect(document.querySelectorAll('.admin-chart-col')).toHaveLength(30)
    expect(screen.getByRole('button', { name: '30d' }).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('AuditoriaPanel', () => {
  const eventos: EventoAuditoria[] = [
    {
      id: '1',
      quando: '14/12, 10:00',
      categoria: 'secrets',
      tipo: 'secret-sonda',
      severidade: 'alto',
      ipHash: 'abc123',
      ipMascara: '203.0.113.x',
      detalhe: 'sondagem de /.git/config',
    },
    {
      id: '2',
      quando: '14/12, 09:00',
      categoria: 'ataque-login',
      tipo: 'login-falha',
      severidade: 'medio',
      ipHash: 'def456',
      ipMascara: '198.51.100.x',
      detalhe: 'senha incorreta',
    },
  ]

  it('filtra por categoria e busca localmente', () => {
    render(
      <AuditoriaPanel
        eventos={eventos}
        categorias={[
          { id: 'secrets', rotulo: 'Busca de secrets' },
          { id: 'ataque-login', rotulo: 'Tentativa de login' },
        ]}
        tipos={['login-falha', 'secret-sonda']}
        iniciais={{ q: '', tipo: '', categoria: '', severidade: '' }}
      />,
    )

    expect(screen.getByText('2 de 2 evento(s)')).toBeTruthy()

    fireEvent.change(document.querySelector('select[name="categoria"]')!, {
      target: { value: 'secrets' },
    })
    expect(screen.getByText('1 de 2 evento(s)')).toBeTruthy()
    let linhas = document.querySelectorAll('tbody tr')
    expect(linhas).toHaveLength(1)
    expect(linhas[0].textContent).toContain('secret-sonda')
    expect(linhas[0].textContent).not.toContain('login-falha')

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }))
    expect(screen.getByText('2 de 2 evento(s)')).toBeTruthy()

    fireEvent.change(document.querySelector('input[name="q"]')!, {
      target: { value: 'senha' },
    })
    expect(screen.getByText('1 de 2 evento(s)')).toBeTruthy()
    linhas = document.querySelectorAll('tbody tr')
    expect(linhas).toHaveLength(1)
    expect(linhas[0].textContent).toContain('login-falha')
  })
})

describe('RelatosPanel', () => {
  const relatos: RelatoLinha[] = [
    {
      id: 'r1',
      categoria: 'erro',
      categoriaRotulo: 'Erro',
      status: 'novo',
      titulo: 'Falha ao salvar laudo',
      descricao: 'Ao clicar em salvar aparece erro genérico.',
      pagina: '/laudos/novo',
      contato: 'autor@exemplo.com',
      autorEmail: 'autor@exemplo.com',
      userAgent: 'Teste/1.0',
      criadoEmLabel: '14/12, 10:00',
      emailStatus: 'enviado',
      emailErro: null,
    },
    {
      id: 'r2',
      categoria: 'melhoria',
      categoriaRotulo: 'Melhoria',
      status: 'resolvido',
      titulo: 'Adicionar filtro por data',
      descricao: 'Seria útil filtrar os relatos por período.',
      pagina: '/feedback',
      contato: null,
      autorEmail: 'outro@exemplo.com',
      userAgent: 'Teste/1.0',
      criadoEmLabel: '13/12, 09:00',
      emailStatus: 'enviado',
      emailErro: null,
    },
  ]

  it('filtra relatos localmente por status e busca', () => {
    render(
      <RelatosPanel
        relatos={relatos}
        categorias={[
          { id: 'erro', rotulo: 'Erro' },
          { id: 'melhoria', rotulo: 'Melhoria' },
        ]}
        iniciais={{ q: '', categoria: '', status: '' }}
      />,
    )

    expect(screen.getByText('2 de 2 relato(s)')).toBeTruthy()
    expect(screen.getByText('Falha ao salvar laudo')).toBeTruthy()
    expect(screen.getByText('Adicionar filtro por data')).toBeTruthy()

    fireEvent.change(document.querySelector('select[name="status"]')!, {
      target: { value: 'novo' },
    })
    expect(screen.getByText('1 de 2 relato(s)')).toBeTruthy()
    expect(screen.getByText('Falha ao salvar laudo')).toBeTruthy()
    expect(screen.queryByText('Adicionar filtro por data')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }))
    fireEvent.change(document.querySelector('input[name="q"]')!, {
      target: { value: 'filtro' },
    })
    expect(screen.getByText('1 de 2 relato(s)')).toBeTruthy()
    expect(screen.getByText('Adicionar filtro por data')).toBeTruthy()
  })
})

describe('BloqueiosPanel', () => {
  const bloqueios: BloqueioLinha[] = [
    {
      ipHash: 'a'.repeat(64),
      ipMascara: '203.0.113.x',
      motivo: 'Tentativas de login',
      criadoPor: 'admin',
      criadoEmLabel: '14/12, 10:00',
      expiraLabel: 'Permanente',
      permanente: true,
    },
    {
      ipHash: 'b'.repeat(64),
      ipMascara: '198.51.100.x',
      motivo: 'Sondagem de secrets',
      criadoPor: 'admin',
      criadoEmLabel: '14/12, 09:00',
      expiraLabel: '15/12, 09:00',
      permanente: false,
    },
  ]

  it('busca bloqueios localmente e mantém a opção de ban permanente', () => {
    render(<BloqueiosPanel bloqueios={bloqueios} buscaInicial="" />)

    expect(screen.getByText('2 de 2')).toBeTruthy()
    expect(document.querySelector('select[name="horas"] option[value="0"]')?.textContent).toBe(
      'Permanente',
    )

    fireEvent.change(document.querySelector('input[name="q"]')!, {
      target: { value: '203' },
    })
    expect(screen.getByText('1 de 2')).toBeTruthy()
    expect(screen.getByText('Tentativas de login')).toBeTruthy()
    expect(screen.queryByText('Sondagem de secrets')).toBeNull()
  })
})

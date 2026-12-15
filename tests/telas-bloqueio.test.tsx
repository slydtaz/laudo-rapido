// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import PaginaEmDesenvolvimento from '@/app/(publico)/em-desenvolvimento/page'
import PaginaManutencao from '@/app/(publico)/manutencao/page'
import PaginaOffline from '@/app/(publico)/offline/page'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'

function comProvedores(conteudo: React.ReactNode) {
  return createElement(ProvedorPreferencias, null, conteudo)
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
})

describe('telas de bloqueio', () => {
  it('/em-desenvolvimento mostra o aviso sem link de login nem conteúdo editável', () => {
    const { container } = render(comProvedores(createElement(PaginaEmDesenvolvimento)))

    expect(screen.getByText('Aplicativo em desenvolvimento')).toBeTruthy()
    expect(screen.getByText('Acesso restrito')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Verificar novamente/ })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /entrar|login/i })).toBeNull()
    expect(container.querySelector('input, textarea, select, [contenteditable]')).toBeNull()
  })

  it('/manutencao mostra a tela genérica de atualização com ações de retorno', () => {
    render(comProvedores(createElement(PaginaManutencao)))

    expect(screen.getByRole('heading', { name: 'Estamos atualizando o LaudoRápido' })).toBeTruthy()
    expect(screen.getByText(/manutenção para uma atualização/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Verificar novamente/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/')
  })

  it('/offline mostra o aviso de sem conexão', () => {
    render(comProvedores(createElement(PaginaOffline)))

    expect(screen.getByText('Sem conexão')).toBeTruthy()
  })
})

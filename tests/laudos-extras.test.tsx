// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import LaudosExtras from '@/components/LaudosExtras'

afterEach(cleanup)

describe('fluxos adicionais de laudos', () => {
  it('monta uma lista de destinatários e mantém o envio bloqueado sem API', () => {
    render(<LaudosExtras screen="share" />)
    fireEvent.change(screen.getByLabelText('E-mail da conta'), { target: { value: 'Pessoa@Empresa.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(screen.getByText('pessoa@empresa.com')).toBeTruthy()
    const enviar = screen.getByRole('button', { name: /Enviar compartilhamento/ }) as HTMLButtonElement
    expect(enviar.disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Remover pessoa@empresa.com' }))
    expect(screen.queryByText('pessoa@empresa.com')).toBeNull()
    expect(enviar.disabled).toBe(true)
  })

  it('alterna entre laudos recebidos e enviados', () => {
    render(<LaudosExtras screen="inbox" />)
    expect(screen.getByText('Inspeção preventiva')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Compartilhados por mim' }))
    expect(screen.getByText('Relato de ocorrência')).toBeTruthy()
    expect(screen.queryByText('Inspeção preventiva')).toBeNull()
  })

  it('abre o construtor e adiciona campos à prévia local sem publicar', () => {
    render(<LaudosExtras screen="templateEditor" />)
    fireEvent.click(screen.getByRole('button', { name: /Adicionar campo/ }))
    expect(screen.getByText('Novo campo *', { exact: false })).toBeTruthy()
    expect((screen.getByRole('button', { name: /Salvar como rascunho/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('seleciona anexos localmente sem habilitar upload', () => {
    render(<LaudosExtras screen="attachments" />)
    const file = new File(['conteúdo'], 'evidencia.pdf', { type: 'application/pdf' })
    fireEvent.change(screen.getByLabelText('Selecionar arquivos'), { target: { files: [file] } })
    expect(screen.getByText('evidencia.pdf')).toBeTruthy()
    expect((screen.getByRole('button', { name: /Enviar anexos/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})

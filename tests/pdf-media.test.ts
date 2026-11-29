import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fotoDataUrl: vi.fn(),
  assinaturaDataUrl: vi.fn(),
}))

vi.mock('../src/lib/storage/client', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/lib/storage/client')>()
  return {
    ...original,
    fotoDataUrl: mocks.fotoDataUrl,
    assinaturaDataUrl: mocks.assinaturaDataUrl,
  }
})

import { prepararMidiaPdf } from '../src/lib/pdf/preparar-midia'
import type { Assinatura, Foto, Visita } from '../src/lib/db/schema'

afterEach(() => {
  mocks.fotoDataUrl.mockReset()
  mocks.assinaturaDataUrl.mockReset()
})

const visitaBase = {
  id: 'v-1',
  empresaId: 'e-1',
  modeloId: null,
  clientId: '55555555-5555-4555-8555-555555555555',
  status: 'entregue' as const,
  dados: { cliente: 'Padaria Central', tipo: 'HVAC', observacoes: 'Serviço concluído' },
  token: 'token-valido',
  capturadoEm: new Date('2026-11-18T10:00:00Z'),
  criadoEm: new Date('2026-11-18T10:00:00Z'),
} satisfies Visita

const fotoBase = {
  id: 'f-1',
  visitaId: 'v-1',
  url: 'visitas/v-1/fotos/foto.png',
  capturadoEm: new Date('2026-11-18T10:00:00Z'),
} satisfies Foto

const assinaturaBase = {
  id: 'a-1',
  visitaId: 'v-1',
  url: 'visitas/v-1/assinatura.png',
  criadoEm: new Date('2026-11-18T10:00:00Z'),
} satisfies Assinatura

describe('preparação de mídia privada para PDF', () => {
  it('resolve fotos e assinatura no servidor sem alterar as referências originais', async () => {
    mocks.fotoDataUrl.mockResolvedValue('data:image/png;base64,Zm90bw==')
    mocks.assinaturaDataUrl.mockResolvedValue('data:image/png;base64,YXNzaW5hdHVyYQ==')

    const resultado = await prepararMidiaPdf({
      ...visitaBase,
      fotos: [fotoBase],
      assinatura: assinaturaBase,
    })

    expect(mocks.fotoDataUrl).toHaveBeenCalledWith(fotoBase.url)
    expect(mocks.assinaturaDataUrl).toHaveBeenCalledWith(assinaturaBase.url)
    expect(resultado.fotos?.[0].url).toMatch(/^data:image\/png;base64,/)
    expect(resultado.assinatura?.url).toMatch(/^data:image\/png;base64,/)
    expect(fotoBase.url).toBe('visitas/v-1/fotos/foto.png')
    expect(assinaturaBase.url).toBe('visitas/v-1/assinatura.png')
  })

  it('não consulta o storage quando a visita não possui mídia', async () => {
    const resultado = await prepararMidiaPdf({
      ...visitaBase,
      fotos: [],
      assinatura: null,
    })

    expect(resultado.fotos).toEqual([])
    expect(resultado.assinatura).toBeNull()
    expect(mocks.fotoDataUrl).not.toHaveBeenCalled()
    expect(mocks.assinaturaDataUrl).not.toHaveBeenCalled()
  })
})

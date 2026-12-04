import { describe, expect, it } from 'vitest'

import { rotaMaisEspecifica } from '@/lib/navegacao/rota-ativa'

const rotas = ['/visitas/nova', '/visitas', '/configuracoes', '/conta', '/planos']

describe('rotaMaisEspecifica', () => {
  it('prefere a rota filha em vez da rota pai', () => {
    expect(rotaMaisEspecifica('/visitas/nova', rotas)).toBe('/visitas/nova')
  })

  it('mantém o histórico ativo nas rotas de detalhe de visitas', () => {
    expect(rotaMaisEspecifica('/visitas/visita-123', rotas)).toBe('/visitas')
  })

  it('aceita barra final sem ativar dois itens', () => {
    expect(rotaMaisEspecifica('/visitas/nova/', rotas)).toBe('/visitas/nova')
  })

  it('não trata prefixos parciais como correspondência de rota', () => {
    expect(rotaMaisEspecifica('/visitas-arquivadas', rotas)).toBeNull()
  })

  it('retorna null quando não existe item correspondente', () => {
    expect(rotaMaisEspecifica('/privacidade', rotas)).toBeNull()
  })
})

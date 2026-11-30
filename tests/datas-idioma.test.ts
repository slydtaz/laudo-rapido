import { describe, expect, it } from 'vitest'

import { formatarData, formatarHora } from '@/lib/i18n/datas'

// 20/11/2026 10:00 em UTC. O fuso do processo não deve mudar o dia: os testes
// usam a data completa para não depender de meia-noite local.
const INSTANTE = new Date(2026, 10, 20, 10, 0, 0)

describe('formatação de data por idioma', () => {
  it('usa a tag de cada idioma em vez do locale do sistema', () => {
    expect(formatarData(INSTANTE, 'ptBR')).toBe('20 de nov. de 2026')
    expect(formatarData(INSTANTE, 'en')).toBe('Nov 20, 2026')
    expect(formatarData(INSTANTE, 'es')).toBe('20 nov 2026')
    expect(formatarData(INSTANTE, 'fr')).toBe('20 nov. 2026')
    expect(formatarData(INSTANTE, 'de')).toBe('20.11.2026')
  })

  it('aceita string ISO e as opções de estilo pedidas pela tela', () => {
    expect(formatarData(INSTANTE.toISOString(), 'de', { dateStyle: 'short' })).toBe('20.11.26')
  })

  it('formata a hora no idioma ativo', () => {
    expect(formatarHora(INSTANTE, 'ptBR')).toMatch(/10:00/)
    expect(formatarHora(INSTANTE, 'de')).toMatch(/10:00/)
  })
})

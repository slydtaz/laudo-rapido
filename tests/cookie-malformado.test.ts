import { describe, expect, it } from 'vitest'

import { lerSessao } from '../src/lib/auth/session'

describe('cookie de sessão malformado', () => {
  it('trata percent-encoding inválido como cookie ausente', async () => {
    const req = new Request('http://localhost/', {
      headers: { cookie: 'sessao=%' },
    })
    await expect(lerSessao(req)).resolves.toBeNull()
  })
})

import { describe, expect, it } from 'vitest'

import { GET } from '../src/app/api/health/route'

describe('GET /api/health', () => {
  it('retorna status ok e o estado do banco', async () => {
    const res = await GET()
    expect(res.status).toBe(200)
    const corpo = (await res.json()) as { status: string; db: string }
    expect(corpo).toMatchObject({ status: 'ok' })
    expect(['up', 'down']).toContain(corpo.db)
  })
})

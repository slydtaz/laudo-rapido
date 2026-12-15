import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

describe('ads.txt do AdSense', () => {
  it('publica a linha oficial do publisher da conta', () => {
    const conteudo = readFileSync(path.join(process.cwd(), 'public', 'ads.txt'), 'utf8').trim()
    expect(conteudo).toBe('google.com, pub-1903855512494155, DIRECT, f08c47fec0942fa0')
  })
})

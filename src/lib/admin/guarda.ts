import { headers } from 'next/headers'
import { notFound } from 'next/navigation'

import { hashIpAdmin, ipAdmin } from './ip'
import { faltamFatores, lerSessaoAdmin } from './sessao'
import { ipBloqueadoAdmin } from './store'
import type { SessaoAdmin } from './token'

export async function exigirAdmin(): Promise<{ sessao: SessaoAdmin; ip: string; ipHash: string }> {
  const sessao = await lerSessaoAdmin()
  if (!sessao || faltamFatores(sessao.fatores).length > 0) notFound()

  const cabecalhos = await headers()
  const valores: Record<string, string> = {}
  for (const chave of ['cookie', 'x-forwarded-for', 'x-real-ip', 'host']) {
    const valor = cabecalhos.get(chave)
    if (valor) valores[chave] = valor
  }
  const req = new Request('http://local', { headers: valores })
  const ip = ipAdmin(req)
  const ipHash = hashIpAdmin(ip)
  if (sessao.ipHash !== ipHash) notFound()
  if (await ipBloqueadoAdmin(ip)) notFound()

  return { sessao, ip, ipHash }
}

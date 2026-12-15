'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { ipAdmin } from '@/lib/admin/ip'
import { adicionarFatorAdmin, ipHashDaRequisicao } from '@/lib/admin/sessao'
import {
  ipBloqueadoAdmin,
  limparTentativasSenhaAdmin,
  podeTentarSenhaAdmin,
  registrarEventoAdmin,
  registrarFalhaSenhaAdmin,
} from '@/lib/admin/store'
import { verificarSenha } from '@/lib/auth/password'

export async function entrarComSenha(formData: FormData) {
  const senha = String(formData.get('senha') || '')
  const cabecalhos = await headers()
  const cabecalhosReq: Record<string, string> = {}
  for (const chave of ['cookie', 'x-forwarded-for', 'x-real-ip', 'host']) {
    const valor = cabecalhos.get(chave)
    if (valor) cabecalhosReq[chave] = valor
  }
  const req = new Request('http://local', { headers: cabecalhosReq })

  let ipHash = ''
  try {
    ipHash = ipHashDaRequisicao(req)
  } catch {
    redirect('/admin/login?erro=senha')
  }

  const ip = ipAdmin(req)
  if (await ipBloqueadoAdmin(ip)) redirect('/admin/login?erro=bloqueado')

  if (!(await podeTentarSenhaAdmin(ipHash))) {
    await registrarEventoAdmin({
      tipo: 'login-limite',
      severidade: 'alto',
      ip,
      detalhe: 'limite de tentativas de senha',
    })
    redirect('/admin/login?erro=limite')
  }

  const hashB64 = process.env.ADMIN_PASSWORD_HASH_B64?.trim()
  const hash = hashB64
    ? Buffer.from(hashB64, 'base64url').toString('utf8')
    : process.env.ADMIN_PASSWORD_HASH?.trim()
  let valida = false
  try {
    valida = Boolean(hash) && (await verificarSenha(senha, hash!))
  } catch {
    valida = false
  }

  if (!valida) {
    await registrarFalhaSenhaAdmin(ipHash)
    await registrarEventoAdmin({
      tipo: 'login-falha',
      severidade: 'medio',
      ip,
      detalhe: 'senha incorreta',
    })
    redirect('/admin/login?erro=senha')
  }

  await limparTentativasSenhaAdmin(ipHash)
  await registrarEventoAdmin({
    tipo: 'login-admin',
    severidade: 'info',
    ip,
    detalhe: 'senha confirmada',
  })
  const resultado = await adicionarFatorAdmin('senha', req)
  redirect(resultado.completo ? '/admin' : '/admin/login?senha=ok')
}

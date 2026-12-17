'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { exigirAdmin } from '@/lib/admin/guarda'
import { mascararIp } from '@/lib/admin/ip'
import { apagarSessaoAdmin } from '@/lib/admin/sessao'
import {
  bloquearIpAdmin,
  bloquearIpHashAdmin,
  desbloquearIpAdmin,
  registrarEventoAdmin,
} from '@/lib/admin/store'
import {
  STATUS_RELATO,
  atualizarStatusRelato,
  type StatusRelato,
} from '@/lib/relatos/store'

function ipValido(valor: string): boolean {
  const v = valor.trim()
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(v)) {
    return v.split('.').every((parte) => Number(parte) >= 0 && Number(parte) <= 255)
  }
  return v.includes(':') && /^[0-9a-fA-F:]+$/.test(v) && v.length <= 45
}

export async function bloquearIp(formData: FormData) {
  const { sessao, ip } = await exigirAdmin()
  const alvo = String(formData.get('ip') || '').trim()
  const motivo = String(formData.get('motivo') || '').trim().slice(0, 300)
  const horasBrutas = Number(formData.get('horas') || 24)
  const permanente = horasBrutas === 0
  const horas = permanente
    ? null
    : Number.isFinite(horasBrutas)
      ? Math.max(1, Math.min(720, Math.round(horasBrutas)))
      : 24

  if (!ipValido(alvo) || !motivo) redirect('/admin?aba=ips&erro=ip')

  await bloquearIpAdmin({
    ip: alvo,
    motivo,
    horas,
    criadoPor: sessao.googleEmail || sessao.githubLogin || 'admin',
  })
  await registrarEventoAdmin({
    tipo: 'ip-bloqueado',
    severidade: 'alto',
    ip,
    detalhe: `bloqueio de ${mascararIp(alvo)} ${permanente ? 'permanente' : `por ${horas}h`}: ${motivo}`,
  })
  revalidatePath('/admin')
  redirect('/admin?aba=ips&ok=bloqueado')
}

export async function bloquearIpAuditoria(formData: FormData) {
  const { sessao, ip, ipHash: ipHashAtual } = await exigirAdmin()
  const ipHash = String(formData.get('ipHash') || '').trim().toLowerCase()
  const ipMascara = String(formData.get('ipMascara') || '').trim().slice(0, 80)
  const motivoBruto = String(formData.get('motivo') || '').trim().slice(0, 300)
  const motivo = motivoBruto || 'Bloqueio manual pela auditoria'
  const horasBrutas = Number(formData.get('horas') ?? 24)
  const permanente = horasBrutas === 0
  const horas = permanente
    ? null
    : Number.isFinite(horasBrutas)
      ? Math.max(1, Math.min(720, Math.round(horasBrutas)))
      : 24

  if (!/^[0-9a-f]{64}$/.test(ipHash) || !ipMascara || ipHash === ipHashAtual) {
    redirect('/admin?aba=auditoria&erro=ip')
  }

  await bloquearIpHashAdmin({
    ipHash,
    ipMascara,
    motivo,
    horas,
    criadoPor: sessao.googleEmail || sessao.githubLogin || 'admin',
  })
  await registrarEventoAdmin({
    tipo: 'ip-bloqueado',
    severidade: 'alto',
    ip,
    detalhe: `bloqueio de ${ipMascara} ${permanente ? 'permanente' : `por ${horas}h`}: ${motivo}`,
  })
  revalidatePath('/admin')
  redirect('/admin?aba=auditoria&ok=bloqueado')
}

export async function desbloquearIp(formData: FormData) {
  const { ip } = await exigirAdmin()
  const ipHash = String(formData.get('ipHash') || '').trim()
  if (!/^[0-9a-f]{64}$/.test(ipHash)) redirect('/admin?aba=ips&erro=ip')

  await desbloquearIpAdmin(ipHash)
  await registrarEventoAdmin({
    tipo: 'ip-desbloqueado',
    severidade: 'info',
    ip,
    detalhe: `desbloqueio de ${ipHash.slice(0, 12)}…`,
  })
  revalidatePath('/admin')
  redirect('/admin?aba=ips&ok=desbloqueado')
}

export async function atualizarRelato(formData: FormData) {
  const { ip } = await exigirAdmin()
  const id = String(formData.get('id') || '').trim()
  const status = String(formData.get('status') || '').trim()
  if (!id || !(STATUS_RELATO as readonly string[]).includes(status)) {
    redirect('/admin?aba=relatos&erro=relato')
  }

  const atualizado = await atualizarStatusRelato(id, status as StatusRelato)
  if (!atualizado) redirect('/admin?aba=relatos&erro=relato')

  await registrarEventoAdmin({
    tipo: 'relato-atualizado',
    categoria: 'relatos',
    severidade: 'info',
    ip,
    detalhe: `relato "${atualizado.titulo.slice(0, 80)}" -> ${status}`,
  })
  revalidatePath('/admin')
  redirect('/admin?aba=relatos&ok=relato')
}

export async function sairAdmin() {
  await apagarSessaoAdmin()
  redirect('/')
}

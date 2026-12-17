import * as arquivo from './store-arquivo'
import * as banco from './store-db'
import type { BloqueioAdmin, EventoAdmin, SeveridadeAdmin } from './store-tipos'

export type { BloqueioAdmin, EventoAdmin, SeveridadeAdmin }

/**
 * Em produção o store fica no Postgres (serverless não mantém arquivos).
 * `ADMIN_STORE_DIR` existe apenas no ambiente local/testes e mantém o
 * adaptador em arquivo para compatibilidade com o MCP local e testes.
 */
export function usandoArquivoLocal(): boolean {
  return Boolean(process.env.ADMIN_STORE_DIR?.trim())
}

export async function registrarEventoAdmin(
  entrada: Parameters<typeof banco.registrarEventoAdmin>[0],
  dedupeSegundos = 0,
): Promise<void> {
  return (usandoArquivoLocal() ? arquivo.registrarEventoAdmin : banco.registrarEventoAdmin)(
    entrada,
    dedupeSegundos,
  )
}

export async function listarEventosAdmin(limite = 100): Promise<EventoAdmin[]> {
  return (usandoArquivoLocal() ? arquivo.listarEventosAdmin : banco.listarEventosAdmin)(limite)
}

export async function listarBloqueiosAdmin(): Promise<BloqueioAdmin[]> {
  return (usandoArquivoLocal() ? arquivo.listarBloqueiosAdmin : banco.listarBloqueiosAdmin)()
}

export async function ipBloqueadoAdmin(ip: string): Promise<boolean> {
  return (usandoArquivoLocal() ? arquivo.ipBloqueadoAdmin : banco.ipBloqueadoAdmin)(ip)
}

export async function bloquearIpAdmin(entrada: {
  ip: string
  motivo: string
  horas: number | null
  criadoPor: string
}): Promise<BloqueioAdmin> {
  return (usandoArquivoLocal() ? arquivo.bloquearIpAdmin : banco.bloquearIpAdmin)(entrada)
}

export async function bloquearIpHashAdmin(entrada: {
  ipHash: string
  ipMascara: string
  motivo: string
  horas: number | null
  criadoPor: string
}): Promise<BloqueioAdmin> {
  return (usandoArquivoLocal() ? arquivo.bloquearIpHashAdmin : banco.bloquearIpHashAdmin)(
    entrada,
  )
}

export async function desbloquearIpAdmin(ipHash: string): Promise<void> {
  return (usandoArquivoLocal() ? arquivo.desbloquearIpAdmin : banco.desbloquearIpAdmin)(ipHash)
}

export async function revogarSessaoAdmin(jti: string, expiraEm: string): Promise<void> {
  return (usandoArquivoLocal() ? arquivo.revogarSessaoAdmin : banco.revogarSessaoAdmin)(
    jti,
    expiraEm,
  )
}

export async function sessaoRevogadaAdmin(jti: string): Promise<boolean> {
  return (usandoArquivoLocal() ? arquivo.sessaoRevogadaAdmin : banco.sessaoRevogadaAdmin)(jti)
}

export async function podeTentarSenhaAdmin(ipHash: string): Promise<boolean> {
  return (usandoArquivoLocal() ? arquivo.podeTentarSenhaAdmin : banco.podeTentarSenhaAdmin)(ipHash)
}

export async function registrarFalhaSenhaAdmin(ipHash: string): Promise<void> {
  return (usandoArquivoLocal() ? arquivo.registrarFalhaSenhaAdmin : banco.registrarFalhaSenhaAdmin)(
    ipHash,
  )
}

export async function limparTentativasSenhaAdmin(ipHash: string): Promise<void> {
  return (
    usandoArquivoLocal() ? arquivo.limparTentativasSenhaAdmin : banco.limparTentativasSenhaAdmin
  )(ipHash)
}

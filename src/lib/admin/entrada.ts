import { assinarTokenAdmin, lerTokenAdmin } from './token'

const TTL_ENTRADA = 15 * 60

/** Link de entrada do card da home; não autentica, só abre o login do admin. */
export function criarEntradaAdmin(usuarioId: string): string | null {
  return assinarTokenAdmin({ tipo: 'entrada-admin', sub: usuarioId }, TTL_ENTRADA)
}

export function verificarEntradaAdmin(token: string | undefined): boolean {
  if (!token) return false
  const dados = lerTokenAdmin<{ tipo: string; sub: string; exp: number }>(token)
  return dados?.tipo === 'entrada-admin' && typeof dados.sub === 'string'
}

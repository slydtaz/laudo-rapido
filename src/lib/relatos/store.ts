import * as arquivo from './store-arquivo'
import * as banco from './store-db'
import {
  CATEGORIAS_RELATO,
  STATUS_RELATO,
  type CategoriaRelato,
  type EmailRelatoStatus,
  type Relato,
  type StatusRelato,
} from './store-tipos'

export {
  CATEGORIAS_RELATO,
  STATUS_RELATO,
  type CategoriaRelato,
  type EmailRelatoStatus,
  type Relato,
  type StatusRelato,
}

/** Em produção usa Postgres; `ADMIN_STORE_DIR` local/testes usa arquivo. */
function usandoArquivoLocal(): boolean {
  return Boolean(process.env.ADMIN_STORE_DIR?.trim())
}

export async function listarRelatos(limite = 200): Promise<Relato[]> {
  return (usandoArquivoLocal() ? arquivo.listarRelatos : banco.listarRelatos)(limite)
}

export async function criarRelato(
  entrada: Parameters<typeof banco.criarRelato>[0],
): Promise<Relato> {
  return (usandoArquivoLocal() ? arquivo.criarRelato : banco.criarRelato)(entrada)
}

export async function atualizarEmailRelato(
  id: string,
  status: EmailRelatoStatus,
  erro?: string,
): Promise<void> {
  return (usandoArquivoLocal() ? arquivo.atualizarEmailRelato : banco.atualizarEmailRelato)(
    id,
    status,
    erro,
  )
}

export async function atualizarStatusRelato(
  id: string,
  status: StatusRelato,
): Promise<Relato | null> {
  return (usandoArquivoLocal() ? arquivo.atualizarStatusRelato : banco.atualizarStatusRelato)(
    id,
    status,
  )
}

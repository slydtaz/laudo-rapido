import type { CategoriaAdmin } from './eventos'

export type SeveridadeAdmin = 'info' | 'baixo' | 'medio' | 'alto' | 'critico'

export type EventoAdmin = {
  id: string
  tipo: string
  categoria?: CategoriaAdmin
  severidade: SeveridadeAdmin
  ipHash: string
  ipMascara: string
  detalhe: string
  criadoEm: string
}

export type BloqueioAdmin = {
  ipHash: string
  ipMascara: string
  motivo: string
  criadoEm: string
  expiraEm: string | null
  criadoPor: string
}

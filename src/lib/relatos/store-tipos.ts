export const CATEGORIAS_RELATO = ['erro', 'melhoria', 'reclamacao', 'outro'] as const
export const STATUS_RELATO = ['novo', 'em-analise', 'resolvido', 'arquivado'] as const

export type CategoriaRelato = (typeof CATEGORIAS_RELATO)[number]
export type StatusRelato = (typeof STATUS_RELATO)[number]
export type EmailRelatoStatus = 'enviado' | 'pendente' | 'falhou' | 'nao-configurado'

export type Relato = {
  id: string
  categoria: CategoriaRelato
  status: StatusRelato
  titulo: string
  descricao: string
  pagina: string
  contato: string | null
  autorEmail: string | null
  empresaId: string | null
  userAgent: string
  criadoEm: string
  emailStatus: EmailRelatoStatus
  emailErro: string | null
}

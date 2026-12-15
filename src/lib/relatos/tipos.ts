export type CodigoRelato = 'inicial' | 'ok' | 'validacao' | 'sessao' | 'limite' | 'falha'

export type EmailRelatoResultado = 'enviado' | 'pendente' | 'falhou' | 'nao-configurado'

export type EstadoRelato = {
  ok: boolean
  codigo: CodigoRelato
  protocolo?: string
  emailStatus?: EmailRelatoResultado
}

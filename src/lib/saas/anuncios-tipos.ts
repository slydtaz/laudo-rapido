import type { EntitlementsPlano, IdPlano } from './planos'

export type PosicaoAnuncio = 'inicio' | 'historico'
export type FormatoAnuncio = 'faixa' | 'card'

export type StatusPlanoPublico = 'ativa' | 'trial' | 'inadimplente' | 'cancelada'

export type AnuncioPublico = {
  id: string
  titulo: string
  corpo: string
  rotulo: string | null
  ctaLabel: string
  ctaUrl: string
  imagemUrl: string | null
  formato: FormatoAnuncio
  posicao: PosicaoAnuncio
}

/** Resposta pública de `/api/v1/plano`; nunca inclui gateway ou observações. */
export type RespostaPlano = {
  plano: {
    id: IdPlano
    status: StatusPlanoPublico
    recursos: EntitlementsPlano
    assentos: number | null
    periodoFim: string | null
  }
  uso?: {
    laudosCriadosHoje: number
    limiteLaudosDia: number | null
  }
  billing?: {
    ativo: boolean
    gateway: 'asaas' | null
    planos: Array<'pro' | 'equipe'>
  }
  assinatura?: {
    origem: 'manual' | 'gateway' | null
    gerenciada: boolean
    statusGateway: string | null
  }
  anuncios: Partial<Record<PosicaoAnuncio, AnuncioPublico[]>>
}

export type CategoriaAdmin =
  | 'ataque-login'
  | 'acesso-db'
  | 'secrets'
  | 'acesso-negado'
  | 'bloqueio-ip'
  | 'relatos'
  | 'oauth'
  | 'sistema'

export const CATEGORIAS_ADMIN: Array<{ id: CategoriaAdmin; rotulo: string }> = [
  { id: 'ataque-login', rotulo: 'Tentativa de login / crack' },
  { id: 'acesso-db', rotulo: 'Acesso ao banco' },
  { id: 'secrets', rotulo: 'Busca de secrets' },
  { id: 'acesso-negado', rotulo: 'Acesso negado' },
  { id: 'bloqueio-ip', rotulo: 'Bloqueio de IP' },
  { id: 'relatos', rotulo: 'Relatos e feedback' },
  { id: 'oauth', rotulo: 'OAuth e sessão' },
  { id: 'sistema', rotulo: 'Sistema' },
]

export function categoriaDoEvento(tipo: string): CategoriaAdmin {
  switch (tipo) {
    case 'login-falha':
    case 'login-limite':
    case 'login-bloqueado':
      return 'ataque-login'
    case 'db-falha':
    case 'db-sonda':
    case 'db-erro':
      return 'acesso-db'
    case 'secret-sonda':
    case 'secret-acesso':
      return 'secrets'
    case 'login-negado':
    case 'acesso-negado':
      return 'acesso-negado'
    case 'ip-bloqueado':
    case 'ip-desbloqueado':
      return 'bloqueio-ip'
    case 'relato-recebido':
    case 'relato-atualizado':
      return 'relatos'
    case 'login-admin':
      return 'oauth'
    default:
      return 'sistema'
  }
}

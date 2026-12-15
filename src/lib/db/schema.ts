import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

import type { Configuracao } from '../configuracao/modelo'
import type { CampoExtraLaudo } from '../modelos/tipos'

export type DadosVisitaPersistida = {
  cliente: string
  tipo: string
  observacoes: string
  camposExtras?: CampoExtraLaudo[]
}

export const statusVisita = pgEnum('status_visita', [
  'rascunho',
  'sincronizada',
  'entregue',
])

export const empresas = pgTable('empresas', {
  id: uuid('id').primaryKey().defaultRandom(),
  nome: text('nome').notNull(),
  logoUrl: text('logo_url'),
  emailAlertas: text('email_alertas'),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
})

export const usuarios = pgTable('usuarios', {
  id: uuid('id').primaryKey().defaultRandom(),
  empresaId: uuid('empresa_id')
    .notNull()
    .references(() => empresas.id),
  email: text('email').notNull().unique(),
  senhaHash: text('senha_hash'),
  nome: text('nome'),
  googleSub: text('google_sub').unique(),
  emailVerificadoEm: timestamp('email_verificado_em', { mode: 'date' }),
  papel: text('papel').notNull().default('colaborador'),
  prioridade: text('prioridade').notNull().default('media'),
  statusMembro: text('status_membro').notNull().default('ativo'),
  avatarUrl: text('avatar_url'),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
})

/** Identidades OAuth fora do Google (hoje GitHub), uma por provider/usuário. */
export const identidadesOauth = pgTable(
  'identidades_oauth',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    provedor: text('provedor').notNull(),
    sub: text('sub').notNull(),
    login: text('login'),
    email: text('email'),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  },
  (tabela) => [
    uniqueIndex('identidades_oauth_provedor_sub_unique').on(
      tabela.provedor,
      tabela.sub,
    ),
    uniqueIndex('identidades_oauth_usuario_provedor_unique').on(
      tabela.usuarioId,
      tabela.provedor,
    ),
  ],
)

export const membrosOrganizacao = pgTable(
  'membros_organizacao',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    papel: text('papel').notNull().default('colaborador'),
    prioridade: text('prioridade').notNull().default('media'),
    statusMembro: text('status_membro').notNull().default('ativo'),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  },
  (tabela) => [
    uniqueIndex('membros_organizacao_empresa_usuario_unique').on(
      tabela.empresaId,
      tabela.usuarioId,
    ),
  ],
)

export const pastas = pgTable('pastas', {
  id: uuid('id').primaryKey().defaultRandom(),
  empresaId: uuid('empresa_id')
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  nome: text('nome').notNull(),
  parentId: uuid('parent_id'),
  escopo: text('escopo').notNull().default('pessoal'),
  proprietarioId: uuid('proprietario_id').references(() => usuarios.id, {
    onDelete: 'set null',
  }),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  atualizadoEm: timestamp('atualizado_em', { mode: 'date' }).defaultNow(),
})

export const modelosVisita = pgTable('modelos_visita', {
  id: uuid('id').primaryKey().defaultRandom(),
  empresaId: uuid('empresa_id')
    .notNull()
    .references(() => empresas.id),
  nome: text('nome').notNull(),
  descricao: text('descricao'),
  categoria: text('categoria').notNull().default('Personalizado'),
  campos: jsonb('campos').$type<Record<string, unknown>[]>().notNull(),
  tokenCompartilhamento: text('token_compartilhamento').unique(),
  criadoPor: uuid('criado_por').references(() => usuarios.id, { onDelete: 'set null' }),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  atualizadoEm: timestamp('atualizado_em', { mode: 'date' }).defaultNow(),
})

export const visitas = pgTable(
  'visitas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id),
    modeloId: uuid('modelo_id').references(() => modelosVisita.id),
    clientId: uuid('client_id').notNull(),
    status: statusVisita('status').notNull().default('rascunho'),
    dados: jsonb('dados').$type<DadosVisitaPersistida>().notNull(),
    token: text('token').unique(),
    pastaId: uuid('pasta_id').references(() => pastas.id, { onDelete: 'set null' }),
    escopo: text('escopo').notNull().default('pessoal'),
    criadoPor: uuid('criado_por').references(() => usuarios.id, { onDelete: 'set null' }),
    capturadoEm: timestamp('capturado_em', { mode: 'date' }).notNull(),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { mode: 'date' }).defaultNow(),
  },
  (tabela) => [
    // Garante idempotência do envio offline por empresa.
    uniqueIndex('visitas_empresa_id_client_id_unique').on(
      tabela.empresaId,
      tabela.clientId,
    ),
  ],
)

/** Snapshot imutável do laudo antes de cada edição/reversão. */
export const visitasHistorico = pgTable('visitas_historico', {
  id: uuid('id').primaryKey().defaultRandom(),
  empresaId: uuid('empresa_id')
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  visitaId: uuid('visita_id')
    .notNull()
    .references(() => visitas.id, { onDelete: 'cascade' }),
  autorId: uuid('autor_id').references(() => usuarios.id, { onDelete: 'set null' }),
  dados: jsonb('dados').$type<DadosVisitaPersistida>().notNull(),
  status: statusVisita('status').notNull(),
  pastaId: uuid('pasta_id').references(() => pastas.id, { onDelete: 'set null' }),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
})

/** Concessões explícitas por laudo, além do autor e do tenant. */
export const visitaPermissoes = pgTable(
  'visita_permissoes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    visitaId: uuid('visita_id')
      .notNull()
      .references(() => visitas.id, { onDelete: 'cascade' }),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    nivel: text('nivel').notNull().default('leitura'),
    criadoPor: uuid('criado_por').references(() => usuarios.id, { onDelete: 'set null' }),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  },
  (tabela) => [
    uniqueIndex('visita_permissoes_visita_usuario_unique').on(
      tabela.visitaId,
      tabela.usuarioId,
    ),
  ],
)

export const comentarios = pgTable('comentarios', {
  id: uuid('id').primaryKey().defaultRandom(),
  empresaId: uuid('empresa_id')
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  visitaId: uuid('visita_id')
    .notNull()
    .references(() => visitas.id, { onDelete: 'cascade' }),
  autorId: uuid('autor_id')
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  corpo: text('corpo').notNull(),
  clientId: text('client_id'),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
})

export const fotos = pgTable('fotos', {
  id: uuid('id').primaryKey().defaultRandom(),
  visitaId: uuid('visita_id')
    .notNull()
    .references(() => visitas.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  capturadoEm: timestamp('capturado_em', { mode: 'date' }).notNull(),
})

export const assinaturas = pgTable('assinaturas', {
  id: uuid('id').primaryKey().defaultRandom(),
  visitaId: uuid('visita_id')
    .notNull()
    .unique()
    .references(() => visitas.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
})

/**
 * Sessões autenticadas. `id` é o token opaco entregue no cookie; sem FKs
 * porque a sessão é uma credencial, não um vínculo relacional do domínio.
 */
export const sessoes = pgTable('sessoes', {
  id: text('id').primaryKey(),
  usuarioId: text('usuario_id').notNull(),
  empresaId: text('empresa_id').notNull(),
  expiraEm: timestamp('expira_em', { mode: 'date' }).notNull(),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
})

/** Tokens de e-mail: só o hash é persistido e cada um é usado uma vez. */
export const tokensAuth = pgTable(
  'tokens_auth',
  {
    id: text('id').primaryKey(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    tipo: text('tipo', { enum: ['verificar_email', 'redefinir_senha'] }).notNull(),
    codigoHash: text('codigo_hash'),
    codigoExpiraEm: timestamp('codigo_expira_em', { mode: 'date' }),
    tentativasCodigo: integer('tentativas_codigo').notNull().default(0),
    expiraEm: timestamp('expira_em', { mode: 'date' }).notNull(),
    usadoEm: timestamp('usado_em', { mode: 'date' }),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  },
  (tabela) => [index('tokens_auth_codigo_hash_idx').on(tabela.codigoHash)],
)

/**
 * Tentativas por chave opaca (IP + e-mail) dentro de uma janela curta.
 * Sem FKs: é um contador de acesso, não um vínculo do domínio.
 */
export const tentativasLogin = pgTable('tentativas_login', {
  chave: text('chave').primaryKey(),
  tentativas: integer('tentativas').notNull().default(0),
  criadoEm: timestamp('criado_em', { mode: 'date' }).notNull().defaultNow(),
})

/** Configuração editável do aplicativo: uma única linha, `chave = 'app'`. */
export const configuracaoApp = pgTable('configuracao_app', {
  chave: text('chave').primaryKey(),
  valor: jsonb('valor').$type<Configuracao>().notNull(),
  atualizadoEm: timestamp('atualizado_em', { mode: 'date' }).defaultNow(),
})

/**
 * Convites de organização. O token bruto só existe na resposta da criação;
 * o banco guarda o hash SHA-256. Convites por e-mail exigem que a conta
 * autenticada use o mesmo e-mail; links e códigos são de uso controlado.
 */
export const convites = pgTable(
  'convites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    email: text('email'),
    papel: text('papel').notNull().default('colaborador'),
    canal: text('canal', { enum: ['email', 'link', 'codigo'] })
      .notNull()
      .default('email'),
    tokenHash: text('token_hash').notNull(),
    codigoHash: text('codigo_hash'),
    mensagem: text('mensagem'),
    status: text('status', {
      enum: ['pendente', 'aceito', 'revogado', 'expirado'],
    })
      .notNull()
      .default('pendente'),
    criadoPor: uuid('criado_por').references(() => usuarios.id, {
      onDelete: 'set null',
    }),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
    expiraEm: timestamp('expira_em', { mode: 'date' }).notNull(),
    aceitoEm: timestamp('aceito_em', { mode: 'date' }),
    aceitoPor: uuid('aceito_por').references(() => usuarios.id, {
      onDelete: 'set null',
    }),
  },
  (tabela) => [
    uniqueIndex('convites_token_hash_unique').on(tabela.tokenHash),
    uniqueIndex('convites_codigo_hash_unique').on(tabela.codigoHash),
  ],
)

/**
 * Trilha de atividade da organização. É append-only pela aplicação; eventos
 * carregam o ator e um resumo legível, sem dados sensíveis no metadata.
 */
export const eventosOrganizacao = pgTable('eventos_organizacao', {
  id: uuid('id').primaryKey().defaultRandom(),
  empresaId: uuid('empresa_id')
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  tipo: text('tipo').notNull(),
  atorId: uuid('ator_id').references(() => usuarios.id, {
    onDelete: 'set null',
  }),
  entidadeId: uuid('entidade_id'),
  titulo: text('titulo').notNull(),
  detalhe: text('detalhe'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
})

/**
 * Caixa de saída de e-mails transacionais. O provedor externo consome os
 * registros pendentes; a aplicação nunca bloqueia a requisição no envio.
 */
export const emailsOutbox = pgTable('emails_outbox', {
  id: uuid('id').primaryKey().defaultRandom(),
  empresaId: uuid('empresa_id').references(() => empresas.id, {
    onDelete: 'cascade',
  }),
  destinatario: text('destinatario').notNull(),
  assunto: text('assunto').notNull(),
  corpo: text('corpo').notNull(),
  tipo: text('tipo').notNull(),
  status: text('status', { enum: ['pendente', 'enviado', 'falhou'] })
    .notNull()
    .default('pendente'),
  tentativas: integer('tentativas').notNull().default(0),
  ultimoErro: text('ultimo_erro'),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  enviadoEm: timestamp('enviado_em', { mode: 'date' }),
})

/**
 * Propostas de mudança no estilo pull request: quem não tem permissão de
 * edição direta propõe a criação/alteração de um laudo, e um gestor aprova
 * ou rejeita. A aprovação aplica a mudança na mesma transação.
 */
export const propostas = pgTable('propostas', {
  id: uuid('id').primaryKey().defaultRandom(),
  empresaId: uuid('empresa_id')
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  tipo: text('tipo', { enum: ['criar_laudo', 'editar_laudo'] }).notNull(),
  visitaId: uuid('visita_id').references(() => visitas.id, {
    onDelete: 'cascade',
  }),
  pastaId: uuid('pasta_id').references(() => pastas.id, {
    onDelete: 'set null',
  }),
  autorId: uuid('autor_id').references(() => usuarios.id, {
    onDelete: 'set null',
  }),
  dados: jsonb('dados')
    .$type<{ cliente: string; tipo: string; observacoes: string }>()
    .notNull(),
  status: text('status', {
    enum: ['pendente', 'aprovada', 'rejeitada', 'cancelada'],
  })
    .notNull()
    .default('pendente'),
  observacao: text('observacao'),
  motivoRejeicao: text('motivo_rejeicao'),
  revisadoPor: uuid('revisado_por').references(() => usuarios.id, {
    onDelete: 'set null',
  }),
  revisadoEm: timestamp('revisado_em', { mode: 'date' }),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  atualizadoEm: timestamp('atualizado_em', { mode: 'date' }).defaultNow(),
})

/**
 * Plano comercial da organização. Uma linha por empresa; ausência de linha
 * significa plano Gratuito. O plano efetivo é sempre resolvido no servidor.
 */
export const planosEmpresa = pgTable('planos_empresa', {
  empresaId: uuid('empresa_id')
    .primaryKey()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  planoId: text('plano_id', { enum: ['gratuito', 'pro', 'equipe', 'empresas'] })
    .notNull()
    .default('gratuito'),
  status: text('status', {
    enum: ['ativa', 'trial', 'inadimplente', 'cancelada'],
  })
    .notNull()
    .default('ativa'),
  origem: text('origem', { enum: ['manual', 'gateway'] })
    .notNull()
    .default('manual'),
  assentos: integer('assentos'),
  precoCentavos: integer('preco_centavos'),
  moeda: text('moeda').notNull().default('BRL'),
  trialAte: timestamp('trial_ate', { mode: 'date' }),
  periodoFim: timestamp('periodo_fim', { mode: 'date' }),
  gatewayClienteId: text('gateway_cliente_id'),
  gatewayAssinaturaId: text('gateway_assinatura_id'),
  observacao: text('observacao'),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  atualizadoEm: timestamp('atualizado_em', { mode: 'date' }).defaultNow(),
})

/**
 * Anúncio próprio (first-party) do plano Gratuito. Conteúdo estruturado, sem
 * HTML livre: o componente React é a única camada de renderização.
 */
export const anuncios = pgTable('anuncios', {
  id: uuid('id').primaryKey().defaultRandom(),
  titulo: text('titulo').notNull(),
  corpo: text('corpo').notNull(),
  rotulo: text('rotulo'),
  ctaLabel: text('cta_label').notNull().default('Saiba mais'),
  ctaUrl: text('cta_url').notNull(),
  imagemUrl: text('imagem_url'),
  formato: text('formato', { enum: ['faixa', 'card'] })
    .notNull()
    .default('faixa'),
  posicao: text('posicao', { enum: ['inicio', 'historico'] })
    .notNull()
    .default('inicio'),
  ativo: boolean('ativo').notNull().default(true),
  prioridade: integer('prioridade').notNull().default(0),
  inicioEm: timestamp('inicio_em', { mode: 'date' }),
  fimEm: timestamp('fim_em', { mode: 'date' }),
  impressoes: integer('impressoes').notNull().default(0),
  cliques: integer('cliques').notNull().default(0),
  criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
})

/**
 * Eventos de anúncio sem IP ou dado pessoal: só o suficiente para medir
 * impressões/cliques e auditar a contagem.
 */
export const anuncioEventos = pgTable(
  'anuncio_eventos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    anuncioId: uuid('anuncio_id')
      .notNull()
      .references(() => anuncios.id, { onDelete: 'cascade' }),
    empresaId: uuid('empresa_id').references(() => empresas.id, {
      onDelete: 'set null',
    }),
    tipo: text('tipo', { enum: ['impressao', 'clique'] }).notNull(),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
  },
  (tabela) => [
    index('anuncio_eventos_anuncio_idx').on(tabela.anuncioId, tabela.tipo),
    index('anuncio_eventos_empresa_idx').on(tabela.empresaId),
  ],
)

/** Eventos de auditoria do painel admin (antes em JSON local). */
export const adminEventos = pgTable(
  'admin_eventos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tipo: text('tipo').notNull(),
    categoria: text('categoria').notNull(),
    severidade: text('severidade').notNull(),
    ipHash: text('ip_hash').notNull(),
    ipMascara: text('ip_mascara').notNull(),
    detalhe: text('detalhe').notNull(),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (tabela) => [
    index('admin_eventos_criado_idx').on(tabela.criadoEm),
    index('admin_eventos_tipo_criado_idx').on(tabela.tipo, tabela.criadoEm),
    index('admin_eventos_ip_criado_idx').on(tabela.ipHash, tabela.criadoEm),
  ],
)

export const adminBloqueios = pgTable('admin_bloqueios', {
  ipHash: text('ip_hash').primaryKey(),
  ipMascara: text('ip_mascara').notNull(),
  motivo: text('motivo').notNull(),
  criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  expiraEm: timestamp('expira_em', { withTimezone: true, mode: 'date' }),
  criadoPor: text('criado_por').notNull(),
})

export const adminRevogados = pgTable(
  'admin_revogados',
  {
    jti: text('jti').primaryKey(),
    expiraEm: timestamp('expira_em', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (tabela) => [index('admin_revogados_expira_idx').on(tabela.expiraEm)],
)

export const adminTentativas = pgTable('admin_tentativas', {
  ipHash: text('ip_hash').primaryKey(),
  contagem: integer('contagem').notNull().default(0),
  expiraEm: timestamp('expira_em', { withTimezone: true, mode: 'date' }).notNull(),
})

/** Relatos de feedback dos usuários (antes em JSON local). */
export const relatos = pgTable(
  'relatos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    categoria: text('categoria', {
      enum: ['erro', 'melhoria', 'reclamacao', 'outro'],
    }).notNull(),
    status: text('status', {
      enum: ['novo', 'em-analise', 'resolvido', 'arquivado'],
    })
      .notNull()
      .default('novo'),
    titulo: text('titulo').notNull(),
    descricao: text('descricao').notNull(),
    pagina: text('pagina').notNull(),
    contato: text('contato'),
    autorEmail: text('autor_email'),
    empresaId: uuid('empresa_id'),
    userAgent: text('user_agent').notNull(),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    emailStatus: text('email_status', {
      enum: ['enviado', 'pendente', 'falhou', 'nao-configurado'],
    })
      .notNull()
      .default('pendente'),
    emailErro: text('email_erro'),
  },
  (tabela) => [
    index('relatos_criado_idx').on(tabela.criadoEm),
    index('relatos_status_criado_idx').on(tabela.status, tabela.criadoEm),
  ],
)

/** Checkout hospedado do gateway (Asaas) para contratar plano pago. */
export const checkoutsAssinatura = pgTable(
  'checkouts_assinatura',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    planoId: text('plano_id', { enum: ['pro', 'equipe'] }).notNull(),
    gateway: text('gateway').notNull().default('asaas'),
    gatewayCheckoutId: text('gateway_checkout_id').notNull(),
    gatewayUrl: text('gateway_url').notNull(),
    status: text('status', {
      enum: ['pendente', 'pago', 'cancelado', 'expirado'],
    })
      .notNull()
      .default('pendente'),
    externalReference: text('external_reference').notNull(),
    valorCentavos: integer('valor_centavos').notNull(),
    criadoPor: uuid('criado_por').references(() => usuarios.id, { onDelete: 'set null' }),
    expiraEm: timestamp('expira_em', { mode: 'date' }),
    pagoEm: timestamp('pago_em', { mode: 'date' }),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { mode: 'date' }).defaultNow(),
  },
  (tabela) => [
    uniqueIndex('checkouts_assinatura_gateway_checkout_id_unique').on(
      tabela.gatewayCheckoutId,
    ),
    uniqueIndex('checkouts_assinatura_external_reference_unique').on(
      tabela.externalReference,
    ),
    index('checkouts_assinatura_empresa_status_idx').on(tabela.empresaId, tabela.status),
  ],
)

/** Idempotência e trilha dos webhooks recebidos do gateway. */
export const eventosBilling = pgTable(
  'eventos_billing',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gateway: text('gateway').notNull().default('asaas'),
    gatewayEventoId: text('gateway_evento_id').notNull(),
    tipo: text('tipo').notNull(),
    status: text('status', {
      enum: ['recebido', 'processado', 'ignorado', 'erro'],
    })
      .notNull()
      .default('recebido'),
    empresaId: uuid('empresa_id').references(() => empresas.id, { onDelete: 'set null' }),
    planoId: text('plano_id'),
    gatewayCheckoutId: text('gateway_checkout_id'),
    gatewayAssinaturaId: text('gateway_assinatura_id'),
    gatewayPagamentoId: text('gateway_pagamento_id'),
    valorCentavos: integer('valor_centavos'),
    erro: text('erro'),
    recebidoEm: timestamp('recebido_em', { mode: 'date' }).defaultNow(),
    processadoEm: timestamp('processado_em', { mode: 'date' }),
  },
  (tabela) => [
    uniqueIndex('eventos_billing_gateway_evento_id_unique').on(
      tabela.gateway,
      tabela.gatewayEventoId,
    ),
    index('eventos_billing_empresa_idx').on(tabela.empresaId),
    index('eventos_billing_status_idx').on(tabela.status),
  ],
)

/** Pagamentos individuais do gateway, para auditoria e idempotência de renovação. */
export const pagamentosBilling = pgTable(
  'pagamentos_billing',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gateway: text('gateway').notNull().default('asaas'),
    gatewayPagamentoId: text('gateway_pagamento_id').notNull(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    planoId: text('plano_id', { enum: ['gratuito', 'pro', 'equipe', 'empresas'] }).notNull(),
    gatewayAssinaturaId: text('gateway_assinatura_id'),
    status: text('status').notNull(),
    valorCentavos: integer('valor_centavos').notNull(),
    vencimentoEm: timestamp('vencimento_em', { mode: 'date' }),
    pagoEm: timestamp('pago_em', { mode: 'date' }),
    criadoEm: timestamp('criado_em', { mode: 'date' }).defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { mode: 'date' }).defaultNow(),
  },
  (tabela) => [
    uniqueIndex('pagamentos_billing_gateway_pagamento_id_unique').on(
      tabela.gateway,
      tabela.gatewayPagamentoId,
    ),
    index('pagamentos_billing_empresa_idx').on(tabela.empresaId),
    index('pagamentos_billing_empresa_criado_idx').on(tabela.empresaId, tabela.criadoEm),
  ],
)

export type Empresa = typeof empresas.$inferSelect
export type Usuario = typeof usuarios.$inferSelect
export type Pasta = typeof pastas.$inferSelect
export type ModeloVisita = typeof modelosVisita.$inferSelect
export type Visita = typeof visitas.$inferSelect
export type Comentario = typeof comentarios.$inferSelect
export type Foto = typeof fotos.$inferSelect
export type Assinatura = typeof assinaturas.$inferSelect
export type SessaoRegistro = typeof sessoes.$inferSelect
export type TokenAuth = typeof tokensAuth.$inferSelect
export type PlanoEmpresa = typeof planosEmpresa.$inferSelect
export type Anuncio = typeof anuncios.$inferSelect
export type AnuncioEvento = typeof anuncioEventos.$inferSelect
export type CheckoutAssinatura = typeof checkoutsAssinatura.$inferSelect
export type EventoBilling = typeof eventosBilling.$inferSelect
export type PagamentoBilling = typeof pagamentosBilling.$inferSelect

import { readFileSync } from 'node:fs'
import { isIP } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import postgres from 'postgres'
import { z } from 'zod'

/**
 * Servidor MCP local do LaudoRápido (perfil admin, transporte stdio).
 *
 * Roda na mesma máquina do site, lê `.env.local` e usa o store/dados do
 * próprio projeto. Nada é exposto em rede: o único canal é o stdio do host.
 * Todo stdout é reservado ao protocolo JSON-RPC; logs vão para stderr.
 */

const ROOT =
  process.env.LAUDO_MCP_ROOT?.trim() ||
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

process.chdir(ROOT)

function carregarEnvLocal() {
  let bruto = ''
  try {
    bruto = readFileSync(path.join(ROOT, '.env.local'), 'utf8')
  } catch {
    return
  }
  for (const linha of bruto.split(/\r?\n/)) {
    const limpa = linha.trim()
    if (!limpa || limpa.startsWith('#')) continue
    const igual = limpa.indexOf('=')
    if (igual <= 0) continue
    const chave = limpa.slice(0, igual).trim()
    let valor = limpa.slice(igual + 1).trim()
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1)
    }
    // Variáveis já presentes no ambiente (ex.: testes) têm prioridade.
    if (process.env[chave] === undefined) process.env[chave] = valor
  }
}

carregarEnvLocal()

const adminStore = await import('../../src/lib/admin/store')
const adminIp = await import('../../src/lib/admin/ip')
const adminEventos = await import('../../src/lib/admin/eventos')
const relatosStore = await import('../../src/lib/relatos/store')

type EventoAdmin = Awaited<ReturnType<typeof adminStore.listarEventosAdmin>>[number]
type Relato = Awaited<ReturnType<typeof relatosStore.listarRelatos>>[number]

let clienteSql: ReturnType<typeof postgres> | null = null

function banco() {
  if (!clienteSql) {
    const url = process.env.DATABASE_URL?.trim()
    if (!url) throw new Error('DATABASE_URL não configurada no .env.local.')
    clienteSql = postgres(url, {
      prepare: false,
      max: 2,
      connect_timeout: 10,
      idle_timeout: 20,
    })
  }
  return clienteSql
}

function resposta(dados: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(dados, null, 2) }],
  }
}

function categoriaDoEvento(evento: EventoAdmin): string {
  return evento.categoria ?? adminEventos.categoriaDoEvento(evento.tipo)
}

function mapearEvento(evento: EventoAdmin) {
  return {
    id: evento.id,
    tipo: evento.tipo,
    categoria: categoriaDoEvento(evento),
    severidade: evento.severidade,
    ipMascara: evento.ipMascara,
    ipHashPrefixo: evento.ipHash.slice(0, 12),
    detalhe: evento.detalhe,
    criadoEm: evento.criadoEm,
  }
}

function normalizarIso(valor: unknown): string | null {
  if (valor instanceof Date) return valor.toISOString()
  if (typeof valor === 'string') return valor
  return null
}

const server = new McpServer({
  name: 'laudo-rapido-admin',
  version: '1.0.0',
})

// ── Leitura: visão geral ────────────────────────────────────────────────────
server.registerTool(
  'laudo_resumo',
  {
    title: 'Resumo do LaudoRápido',
    description:
      'KPIs atuais do site (empresas, usuários, visitas, laudos entregues, assinaturas), eventos nas últimas 24h, bloqueios de IP e relatos por status.',
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  async () => {
    const [linha] = await banco()`
      select
        (select count(*)::int from empresas) as empresas,
        (select count(*)::int from usuarios) as usuarios,
        (select count(*)::int from visitas) as visitas,
        (select count(*)::int from visitas where status = 'entregue') as laudos_entregues,
        (select count(*)::int from assinaturas) as assinaturas
    `
    const eventos = await adminStore.listarEventosAdmin(1000)
    const bloqueios = await adminStore.listarBloqueiosAdmin()
    const relatos = await relatosStore.listarRelatos(1000)

    const corte24h = Date.now() - 24 * 60 * 60 * 1000
    const eventos24h = eventos.filter(
      (evento) => new Date(evento.criadoEm).getTime() >= corte24h,
    )
    const porCategoria: Record<string, number> = {}
    for (const evento of eventos24h) {
      const categoria = categoriaDoEvento(evento)
      porCategoria[categoria] = (porCategoria[categoria] ?? 0) + 1
    }
    const relatosPorStatus: Record<string, number> = {}
    for (const relato of relatos) {
      relatosPorStatus[relato.status] = (relatosPorStatus[relato.status] ?? 0) + 1
    }

    return resposta({
      site: { empresas: Number(linha?.empresas ?? 0), usuarios: Number(linha?.usuarios ?? 0), visitas: Number(linha?.visitas ?? 0), laudosEntregues: Number(linha?.laudos_entregues ?? 0), assinaturas: Number(linha?.assinaturas ?? 0) },
      eventos: {
        totalArmazenado: eventos.length,
        ultimas24h: eventos24h.length,
        altosOuCriticos24h: eventos24h.filter(
          (evento) => evento.severidade === 'alto' || evento.severidade === 'critico',
        ).length,
        porCategoria24h: porCategoria,
      },
      bloqueios: {
        ativos: bloqueios.length,
        permanentes: bloqueios.filter((bloqueio) => !bloqueio.expiraEm).length,
      },
      relatos: {
        total: relatos.length,
        abertos: (relatosPorStatus.novo ?? 0) + (relatosPorStatus['em-analise'] ?? 0),
        porStatus: relatosPorStatus,
      },
      geradoEm: new Date().toISOString(),
    })
  },
)

// ── Leitura: eventos de auditoria/segurança ────────────────────────────────
server.registerTool(
  'laudo_eventos',
  {
    title: 'Eventos de segurança e auditoria',
    description:
      'Lista os eventos administrativos mais recentes (login, bloqueios, sondas de secrets/DB, relatos etc.) com filtros por categoria, severidade, tipo e texto.',
    inputSchema: z.object({
      categoria: z.string().max(40).optional().describe('Categoria do evento, ex.: ataque-login, secrets, acesso-db, relatos'),
      severidade: z.enum(['critico', 'alto', 'medio', 'baixo', 'info']).optional(),
      tipo: z.string().max(60).optional().describe('Tipo exato do evento, ex.: login-falha, secret-sonda'),
      busca: z.string().max(120).optional().describe('Texto livre em tipo, detalhe, IP mascarado ou hash'),
      limite: z.number().int().min(1).max(200).default(50),
    }),
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  async (args) => {
    const limite = args.limite ?? 50
    const busca = (args.busca || '').trim().toLowerCase()
    const eventos = await adminStore.listarEventosAdmin(1000)
    const filtrados = eventos.filter((evento) => {
      const categoria = categoriaDoEvento(evento)
      if (args.categoria && categoria !== args.categoria) return false
      if (args.severidade && evento.severidade !== args.severidade) return false
      if (args.tipo && evento.tipo !== args.tipo) return false
      if (!busca) return true
      return [evento.tipo, evento.detalhe, evento.ipMascara, evento.ipHash, categoria].some(
        (valor) => valor.toLowerCase().includes(busca),
      )
    })
    return resposta({
      total: filtrados.length,
      retornados: Math.min(filtrados.length, limite),
      eventos: filtrados.slice(0, limite).map(mapearEvento),
    })
  },
)

// ── Leitura: atividade suspeita agregada por IP ────────────────────────────
server.registerTool(
  'laudo_atividade_suspeita',
  {
    title: 'Atividade suspeita por IP',
    description:
      'Agrupa os eventos das últimas N horas por IP mascarado, calcula um score de risco (severidade + categorias de ataque/sondagem) e indica se o IP já está bloqueado.',
    inputSchema: z.object({
      horas: z.number().int().min(1).max(168).default(24),
      limite: z.number().int().min(1).max(30).default(10),
    }),
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  async (args) => {
    const horas = args.horas ?? 24
    const limite = args.limite ?? 10
    const corte = Date.now() - horas * 60 * 60 * 1000
    const eventos = await adminStore.listarEventosAdmin(1000)
    const bloqueios = await adminStore.listarBloqueiosAdmin()
    const bloqueados = new Set(bloqueios.map((bloqueio) => bloqueio.ipHash))
    const recentes = eventos.filter(
      (evento) => new Date(evento.criadoEm).getTime() >= corte,
    )

    const pesosSeveridade: Record<string, number> = {
      critico: 4,
      alto: 3,
      medio: 2,
      baixo: 1,
      info: 0,
    }
    const categoriasDeAtaque = new Set([
      'ataque-login',
      'secrets',
      'acesso-db',
      'acesso-negado',
    ])
    type Grupo = {
      ipMascara: string
      ipHashPrefixo: string
      eventos: number
      criticos: number
      altos: number
      medios: number
      categorias: Record<string, number>
      tipos: Record<string, number>
      primeiraAtividade: string
      ultimaAtividade: string
      bloqueado: boolean
      risco: number
    }
    const grupos = new Map<string, Grupo>()

    for (const evento of recentes) {
      const categoria = categoriaDoEvento(evento)
      const chave = evento.ipHash
      const grupo =
        grupos.get(chave) ??
        {
          ipMascara: evento.ipMascara,
          ipHashPrefixo: evento.ipHash.slice(0, 12),
          eventos: 0,
          criticos: 0,
          altos: 0,
          medios: 0,
          categorias: {},
          tipos: {},
          primeiraAtividade: evento.criadoEm,
          ultimaAtividade: evento.criadoEm,
          bloqueado: bloqueados.has(evento.ipHash),
          risco: 0,
        }
      grupo.eventos += 1
      if (evento.severidade === 'critico') grupo.criticos += 1
      if (evento.severidade === 'alto') grupo.altos += 1
      if (evento.severidade === 'medio') grupo.medios += 1
      grupo.categorias[categoria] = (grupo.categorias[categoria] ?? 0) + 1
      grupo.tipos[evento.tipo] = (grupo.tipos[evento.tipo] ?? 0) + 1
      grupo.risco += pesosSeveridade[evento.severidade] ?? 0
      if (categoriasDeAtaque.has(categoria)) grupo.risco += 2
      if (evento.criadoEm < grupo.primeiraAtividade) grupo.primeiraAtividade = evento.criadoEm
      if (evento.criadoEm > grupo.ultimaAtividade) grupo.ultimaAtividade = evento.criadoEm
      grupos.set(chave, grupo)
    }

    const suspeitos = Array.from(grupos.values())
      .sort((a, b) => b.risco - a.risco || b.eventos - a.eventos)
      .slice(0, limite)

    const porCategoria: Record<string, number> = {}
    const porSeveridade: Record<string, number> = {}
    for (const evento of recentes) {
      const categoria = categoriaDoEvento(evento)
      porCategoria[categoria] = (porCategoria[categoria] ?? 0) + 1
      porSeveridade[evento.severidade] = (porSeveridade[evento.severidade] ?? 0) + 1
    }

    return resposta({
      janelaHoras: horas,
      eventosAnalisados: recentes.length,
      ipsDistintos: grupos.size,
      bloqueiosAtivos: bloqueios.length,
      porCategoria,
      porSeveridade,
      suspeitos,
      alertasRecentes: recentes
        .filter((evento) => evento.severidade === 'critico' || evento.severidade === 'alto')
        .slice(0, 15)
        .map(mapearEvento),
      geradoEm: new Date().toISOString(),
    })
  },
)

// ── Bloqueios de IP ─────────────────────────────────────────────────────────
server.registerTool(
  'laudo_bloqueios',
  {
    title: 'IPs bloqueados',
    description: 'Lista os bloqueios de IP ativos (temporários e permanentes), com motivo, autor e hash HMAC.',
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  async () => {
    const bloqueios = await adminStore.listarBloqueiosAdmin()
    return resposta({
      total: bloqueios.length,
      permanentes: bloqueios.filter((bloqueio) => !bloqueio.expiraEm).length,
      bloqueios: bloqueios.map((bloqueio) => ({
        ipMascara: bloqueio.ipMascara,
        ipHash: bloqueio.ipHash,
        motivo: bloqueio.motivo,
        criadoEm: bloqueio.criadoEm,
        expiraEm: bloqueio.expiraEm,
        permanente: !bloqueio.expiraEm,
        criadoPor: bloqueio.criadoPor,
      })),
    })
  },
)

server.registerTool(
  'laudo_bloquear_ip',
  {
    title: 'Bloquear IP',
    description:
      'Bloqueia um IP (IPv4 ou IPv6) no painel do site. horas entre 1 e 720; use 0 ou null para bloqueio permanente. A ação é registrada na auditoria como autor mcp:laudo-admin.',
    inputSchema: z.object({
      ip: z.string().min(2).max(45).describe('IP exato a bloquear (IPv4 ou IPv6)'),
      motivo: z.string().min(3).max(300),
      horas: z.number().int().min(0).max(720).nullable().optional().describe('Duração em horas (1–720). 0 ou null = permanente. Padrão: 24h.'),
    }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  },
  async (args) => {
    const ip = args.ip.trim()
    if (isIP(ip) === 0) {
      throw new Error('IP inválido. Informe IPv4 ou IPv6 sem máscara.')
    }
    const motivo = args.motivo.trim().slice(0, 300)
    if (motivo.length < 3) throw new Error('Informe um motivo com pelo menos 3 caracteres.')

    let horas: number | null
    if (args.horas === null || args.horas === 0) horas = null
    else if (args.horas === undefined) horas = 24
    else horas = Math.max(1, Math.min(720, Math.round(args.horas)))

    const bloqueio = await adminStore.bloquearIpAdmin({
      ip,
      motivo,
      horas,
      criadoPor: 'mcp:laudo-admin',
    })
    await adminStore.registrarEventoAdmin({
      tipo: 'ip-bloqueado',
      categoria: 'bloqueio-ip',
      severidade: 'alto',
      ip: 'local',
      detalhe: `bloqueio via MCP de ${adminIp.mascararIp(ip)} ${horas === null ? 'permanente' : `por ${horas}h`}: ${motivo}`,
    })
    return resposta({
      ok: true,
      ipMascara: bloqueio.ipMascara,
      ipHashPrefixo: bloqueio.ipHash.slice(0, 12),
      motivo: bloqueio.motivo,
      criadoEm: bloqueio.criadoEm,
      expiraEm: bloqueio.expiraEm,
      permanente: !bloqueio.expiraEm,
      criadoPor: bloqueio.criadoPor,
    })
  },
)

server.registerTool(
  'laudo_desbloquear_ip',
  {
    title: 'Desbloquear IP',
    description:
      'Remove um bloqueio de IP. Informe o ipHash (64 hex) ou o IP original para calcular o hash HMAC. Registra o desbloqueio na auditoria.',
    inputSchema: z.object({
      ipHash: z.string().regex(/^[0-9a-f]{64}$/i).optional().describe('Hash HMAC do IP (retornado por laudo_bloqueios)'),
      ip: z.string().min(2).max(45).optional().describe('IP original (alternativa ao ipHash)'),
    }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  },
  async (args) => {
    let hash = (args.ipHash || '').trim().toLowerCase()
    if (!hash && args.ip) {
      const ip = args.ip.trim()
      if (isIP(ip) === 0) throw new Error('IP inválido. Informe IPv4 ou IPv6 sem máscara.')
      hash = adminIp.hashIpAdmin(ip)
    }
    if (!/^[0-9a-f]{64}$/.test(hash)) {
      throw new Error('Informe ipHash (64 hex) ou ip válido.')
    }
    const existia = (await adminStore.listarBloqueiosAdmin()).some(
      (bloqueio) => bloqueio.ipHash === hash,
    )
    await adminStore.desbloquearIpAdmin(hash)
    await adminStore.registrarEventoAdmin({
      tipo: 'ip-desbloqueado',
      categoria: 'bloqueio-ip',
      severidade: 'info',
      ip: 'local',
      detalhe: `desbloqueio via MCP de ${hash.slice(0, 12)}…`,
    })
    return resposta({
      ok: true,
      existia,
      ipHashPrefixo: hash.slice(0, 12),
      mensagem: existia ? 'Bloqueio removido.' : 'Não havia bloqueio ativo para este hash.',
    })
  },
)

// ── Relatos / feedback ──────────────────────────────────────────────────────
server.registerTool(
  'laudo_relatos',
  {
    title: 'Relatos de feedback',
    description:
      'Lista os relatos enviados pelo site (erros, melhorias, reclamações, outros) com filtros por categoria, status e texto.',
    inputSchema: z.object({
      categoria: z.enum(['erro', 'melhoria', 'reclamacao', 'outro']).optional(),
      status: z.enum(['novo', 'em-analise', 'resolvido', 'arquivado']).optional(),
      busca: z.string().max(120).optional(),
      limite: z.number().int().min(1).max(200).default(50),
    }),
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  async (args) => {
    const limite = args.limite ?? 50
    const busca = (args.busca || '').trim().toLowerCase()
    const relatos = await relatosStore.listarRelatos(1000)
    const filtrados = relatos.filter((relato: Relato) => {
      if (args.categoria && relato.categoria !== args.categoria) return false
      if (args.status && relato.status !== args.status) return false
      if (!busca) return true
      return [relato.titulo, relato.descricao, relato.pagina, relato.autorEmail ?? '', relato.contato ?? ''].some(
        (valor) => valor.toLowerCase().includes(busca),
      )
    })
    return resposta({
      total: filtrados.length,
      retornados: Math.min(filtrados.length, limite),
      relatos: filtrados.slice(0, limite),
    })
  },
)

server.registerTool(
  'laudo_atualizar_relato',
  {
    title: 'Atualizar status de relato',
    description: 'Muda o status de um relato (novo, em-analise, resolvido, arquivado) e registra na auditoria.',
    inputSchema: z.object({
      id: z.string().min(1).max(80).describe('Protocolo/id do relato'),
      status: z.enum(['novo', 'em-analise', 'resolvido', 'arquivado']),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  },
  async (args) => {
    const atualizado = await relatosStore.atualizarStatusRelato(args.id, args.status)
    if (!atualizado) throw new Error('Relato não encontrado.')
    await adminStore.registrarEventoAdmin({
      tipo: 'relato-atualizado',
      categoria: 'relatos',
      severidade: 'info',
      ip: 'local',
      detalhe: `relato via MCP "${atualizado.titulo.slice(0, 80)}" -> ${atualizado.status}`,
    })
    return resposta(atualizado)
  },
)

// ── Usuários ────────────────────────────────────────────────────────────────
server.registerTool(
  'laudo_usuarios',
  {
    title: 'Usuários do site',
    description:
      'Lista usuários (e-mail, nome, papel, status, empresa, data de criação). Nunca retorna senha, hash ou identificadores OAuth.',
    inputSchema: z.object({
      busca: z.string().max(120).optional().describe('Filtra por e-mail ou nome'),
      limite: z.number().int().min(1).max(100).default(25),
    }),
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  async (args) => {
    const limite = args.limite ?? 25
    const termo = args.busca?.trim() ? `%${args.busca.trim().slice(0, 80)}%` : '%'
    const linhas = await banco()`
      select u.email, u.nome, u.papel, u.status_membro as "statusMembro", u.criado_em as "criadoEm", e.nome as empresa
        from usuarios u
        left join empresas e on e.id = u.empresa_id
       where u.email ilike ${termo} or coalesce(u.nome, '') ilike ${termo}
       order by u.criado_em desc nulls last
       limit ${limite}
    `
    return resposta({
      total: linhas.length,
      usuarios: linhas.map((linha) => ({
        email: String(linha.email ?? ''),
        nome: linha.nome ? String(linha.nome) : null,
        papel: String(linha.papel ?? ''),
        statusMembro: String(linha.statusMembro ?? ''),
        empresa: linha.empresa ? String(linha.empresa) : null,
        criadoEm: normalizarIso(linha.criadoEm),
      })),
    })
  },
)

// ── Saúde do sistema ────────────────────────────────────────────────────────
server.registerTool(
  'laudo_saude',
  {
    title: 'Saúde do site e do store',
    description:
      'Verifica banco (latência), última migração, runtime, contagem do store de eventos/bloqueios/relatos e se o envio de e-mail de relatos está configurado. Não expõe secrets.',
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  async () => {
    let bancoOk = false
    let dbLatenciaMs: number | null = null
    try {
      const inicio = Date.now()
      await banco()`select 1`
      dbLatenciaMs = Date.now() - inicio
      bancoOk = true
    } catch {
      bancoOk = false
    }
    let ultimaMigracao: string | null = null
    try {
      const linhas = await banco()`select nome from migracoes_aplicadas order by aplicado_em desc limit 1`
      ultimaMigracao = linhas[0]?.nome ? String(linhas[0].nome) : null
    } catch {
      ultimaMigracao = null
    }
    const eventos = await adminStore.listarEventosAdmin(1000)
    const bloqueios = await adminStore.listarBloqueiosAdmin()
    const relatos = await relatosStore.listarRelatos(1000)
    return resposta({
      ok: bancoOk,
      dbLatenciaMs,
      ultimaMigracao,
      runtime: {
        node: process.version,
        plataforma: `${process.platform}/${process.arch}`,
        uptimeSegundos: Math.round(process.uptime()),
        memoriaRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      },
      store: {
        diretorio: process.env.ADMIN_STORE_DIR?.trim() || 'Postgres',
        eventos: eventos.length,
        bloqueios: bloqueios.length,
        bloqueiosPermanentes: bloqueios.filter((bloqueio) => !bloqueio.expiraEm).length,
        relatos: relatos.length,
        relatosAbertos: relatos.filter(
          (relato) => relato.status === 'novo' || relato.status === 'em-analise',
        ).length,
      },
      emailRelatosConfigurado: Boolean(
        process.env.RELATOS_EMAIL_WEBHOOK_URL?.trim() ||
          process.env.EMAIL_WEBHOOK_URL?.trim() ||
          process.env.RESEND_API_KEY?.trim(),
      ),
      destinoRelatosConfigurado: Boolean(
        process.env.RELATOS_EMAIL?.trim() || process.env.EMAIL_PERMITIDO?.trim(),
      ),
      geradoEm: new Date().toISOString(),
    })
  },
)

const transport = new StdioServerTransport()
await server.connect(transport)

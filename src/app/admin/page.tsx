import Link from 'next/link'
import { headers } from 'next/headers'
import { asc, eq, sql } from 'drizzle-orm'

import AdminShell from '@/components/admin/AdminShell'
import AtividadeChart, { type DiaAtividade } from '@/components/admin/AtividadeChart'
import AuditoriaPanel, {
  type EventoAuditoria,
} from '@/components/admin/AuditoriaPanel'
import BloqueiosPanel, {
  type BloqueioLinha,
} from '@/components/admin/BloqueiosPanel'
import RelatosPanel, {
  type RelatoLinha,
} from '@/components/admin/RelatosPanel'
import UsuariosPanel, {
  type UsuarioAdminLinha,
} from '@/components/admin/UsuariosPanel'
import MarcaLaudo from '@/components/MarcaLaudo'
import { CATEGORIAS_ADMIN, categoriaDoEvento } from '@/lib/admin/eventos'
import { exigirAdmin } from '@/lib/admin/guarda'
import { mascararIp } from '@/lib/admin/ip'
import { listarBloqueiosAdmin, listarEventosAdmin } from '@/lib/admin/store'
import { db } from '@/lib/db/client'
import { empresas, planosEmpresa, usuarios } from '@/lib/db/schema'
import { rotuloCategoriaRelato } from '@/lib/relatos/email'
import { CATEGORIAS_RELATO, listarRelatos } from '@/lib/relatos/store'

import { sairAdmin } from './acoes'

const ABAS = [
  { id: 'visao', rotulo: 'Visão geral' },
  { id: 'usuarios', rotulo: 'Usuários' },
  { id: 'relatos', rotulo: 'Relatos' },
  { id: 'ips', rotulo: 'Tráfego e IPs' },
  { id: 'apis', rotulo: 'APIs e integridade' },
  { id: 'tecnico', rotulo: 'Técnico' },
  { id: 'auditoria', rotulo: 'Auditoria' },
] as const

const PRECOS: Record<string, number> = { pro: 2990, equipe: 7990, empresas: 0 }
const LIMITE_USUARIOS_ADMIN = 500

const FORMATO_DATA_HORA = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
})

const FORMATO_MOEDA = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

function dataHora(iso: string) {
  try {
    const data = new Date(iso)
    if (Number.isNaN(data.getTime())) return iso
    return FORMATO_DATA_HORA.format(data)
  } catch {
    return iso
  }
}

function moeda(centavos: number) {
  return FORMATO_MOEDA.format(centavos / 100)
}

function chaveDia(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`
}

function serieAtividade(
  linhas: Array<{ dia: string; tipo: string; total: number }>,
  dias: number,
): DiaAtividade[] {
  const mapa = new Map<string, { visitas: number; assinaturas: number }>()
  for (const linha of linhas) {
    const atual = mapa.get(linha.dia) ?? { visitas: 0, assinaturas: 0 }
    if (linha.tipo === 'visita') atual.visitas = Number(linha.total)
    if (linha.tipo === 'assinatura') atual.assinaturas = Number(linha.total)
    mapa.set(linha.dia, atual)
  }
  const hoje = new Date()
  return Array.from({ length: dias }, (_, indice) => {
    const data = new Date(hoje)
    data.setDate(hoje.getDate() - (dias - 1 - indice))
    const valores = mapa.get(chaveDia(data)) ?? { visitas: 0, assinaturas: 0 }
    return {
      rotulo: data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      ...valores,
    }
  })
}

function serieEventos(eventos: Array<{ criadoEm: string }>) {
  const mapa = new Map<string, number>()
  for (const evento of eventos) {
    const data = new Date(evento.criadoEm)
    if (Number.isNaN(data.getTime())) continue
    const chave = chaveDia(data)
    mapa.set(chave, (mapa.get(chave) ?? 0) + 1)
  }
  const hoje = new Date()
  return Array.from({ length: 14 }, (_, indice) => {
    const data = new Date(hoje)
    data.setDate(hoje.getDate() - (13 - indice))
    return {
      rotulo: data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      total: mapa.get(chaveDia(data)) ?? 0,
    }
  })
}

type ResumoLinha = {
  empresas: number
  usuarios: number
  visitas: number
  laudos: number
  assinaturas: number
  visitas_status: Array<{ status: string; total: number }> | null
  usuarios_papel: Array<{ papel: string; total: number }> | null
}

async function medirBanco(): Promise<number> {
  const inicio = Date.now()
  await db.execute(sql`select 1`)
  return Date.now() - inicio
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    aba?: string
    ok?: string
    erro?: string
    q?: string
    tipo?: string
    severidade?: string
    categoria?: string
    status?: string
    periodo?: string
  }>
}) {
  const { sessao, ip } = await exigirAdmin()
  const params = await searchParams
  const aba = ABAS.some((item) => item.id === params.aba) ? params.aba! : 'visao'
  const busca = (params.q || '').trim().slice(0, 120)
  const filtroTipo = (params.tipo || '').trim()
  const filtroSeveridade = (params.severidade || '').trim()
  const filtroCategoria = (params.categoria || '').trim()
  const filtroStatusRelato = (params.status || '').trim()
  const periodoInicial =
    params.periodo === '7' || params.periodo === '30' ? Number(params.periodo) : 14

  // Tudo o que o painel precisa é disparado de uma vez: antes eram ~8 idas
  // sequenciais ao banco (cada uma ~130ms neste pooler), o que somava >1s.
  const [
    resumoR,
    planosR,
    atividadeR,
    recentesR,
    migracaoR,
    latenciaR,
    eventosR,
    bloqueiosR,
    relatosR,
    cabecalhosR,
    usuariosListaR,
  ] = await Promise.allSettled([
    db.execute(sql`
      select
        (select count(*)::int from empresas) as empresas,
        (select count(*)::int from usuarios) as usuarios,
        (select count(*)::int from visitas) as visitas,
        (select count(*)::int from visitas where status = 'entregue') as laudos,
        (select count(*)::int from assinaturas) as assinaturas,
        (select coalesce(json_agg(x), '[]'::json) from (
          select status, count(*)::int as total from visitas group by status
        ) x) as visitas_status,
        (select coalesce(json_agg(y), '[]'::json) from (
          select papel, count(*)::int as total from usuarios group by papel
        ) y) as usuarios_papel
    `),
    db
      .select({
        planoId: planosEmpresa.planoId,
        status: planosEmpresa.status,
        precoCentavos: planosEmpresa.precoCentavos,
      })
      .from(planosEmpresa),
    db.execute(sql`
      select to_char(date_trunc('day', criado_em), 'YYYY-MM-DD') as dia,
             'visita' as tipo, count(*)::int as total
        from visitas
       where criado_em >= now() - make_interval(days => ${29})
       group by 1
      union all
      select to_char(date_trunc('day', criado_em), 'YYYY-MM-DD') as dia,
             'assinatura' as tipo, count(*)::int as total
        from assinaturas
       where criado_em >= now() - make_interval(days => ${29})
       group by 1
    `),
    db.select({ email: usuarios.email, papel: usuarios.papel }).from(usuarios).limit(8),
    db.execute(sql`select nome from migracoes_aplicadas order by aplicado_em desc limit 1`),
    medirBanco(),
    listarEventosAdmin(120),
    listarBloqueiosAdmin(),
    listarRelatos(200),
    headers(),
    db
      .select({
        id: usuarios.id,
        nome: usuarios.nome,
        email: usuarios.email,
        papel: usuarios.papel,
        statusMembro: usuarios.statusMembro,
        criadoEm: usuarios.criadoEm,
        emailVerificadoEm: usuarios.emailVerificadoEm,
        empresaNome: empresas.nome,
      })
      .from(usuarios)
      .leftJoin(empresas, eq(usuarios.empresaId, empresas.id))
      .orderBy(sql`${usuarios.criadoEm} desc nulls last`, asc(usuarios.email))
      .limit(LIMITE_USUARIOS_ADMIN),
  ])

  const resumo =
    resumoR.status === 'fulfilled'
      ? ((resumoR.value as unknown as ResumoLinha[])[0] ?? null)
      : null
  const totalEmpresas = resumo ? Number(resumo.empresas) : null
  const totalUsuarios = resumo ? Number(resumo.usuarios) : null
  const totalVisitas = resumo ? Number(resumo.visitas) : null
  const totalLaudos = resumo ? Number(resumo.laudos) : null
  const totalAssinaturas = resumo ? Number(resumo.assinaturas) : null
  const visitasPorStatus = (resumo?.visitas_status ?? []).map((linha) => ({
    id: String(linha.status),
    total: Number(linha.total ?? 0),
  }))
  const usuariosPorPapel = (resumo?.usuarios_papel ?? []).map((linha) => ({
    id: String(linha.papel),
    total: Number(linha.total ?? 0),
  }))

  const planosOk = planosR.status === 'fulfilled'
  const planos = planosOk ? planosR.value : []

  const dbLatenciaMs = latenciaR.status === 'fulfilled' ? latenciaR.value : null
  const bancoOk = dbLatenciaMs !== null || resumoR.status === 'fulfilled'

  const ultimaMigracao =
    migracaoR.status === 'fulfilled'
      ? ((migracaoR.value as unknown as Array<{ nome?: string }>)[0]?.nome ?? '—')
      : '—'

  const atividade =
    atividadeR.status === 'fulfilled'
      ? (atividadeR.value as unknown as Array<{ dia: string; tipo: string; total: number }>)
      : []

  const recentes = recentesR.status === 'fulfilled' ? recentesR.value : []
  const eventos = eventosR.status === 'fulfilled' ? eventosR.value : []
  const bloqueios = bloqueiosR.status === 'fulfilled' ? bloqueiosR.value : []
  const relatos = relatosR.status === 'fulfilled' ? relatosR.value : []
  const usuariosLista = usuariosListaR.status === 'fulfilled' ? usuariosListaR.value : []

  const cabecalhos = cabecalhosR.status === 'fulfilled' ? cabecalhosR.value : null
  const host = cabecalhos?.get('host') || '—'
  const agente = (cabecalhos?.get('user-agent') || '—').slice(0, 180)
  const ambiente = process.env.VERCEL_ENV || process.env.NODE_ENV || 'local'
  const commit =
    (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT || '').slice(0, 7) || 'local'
  const inicioSegundos = Math.round(process.uptime())
  const memoriaMb = Math.round(process.memoryUsage().rss / 1024 / 1024)
  const ipMascarado = mascararIp(ip)

  const ativos = planos.filter((plano) => plano.status === 'ativa')
  const pagos = ativos.filter((plano) => plano.planoId !== 'gratuito')
  const mrrCentavos = pagos.reduce(
    (soma, plano) => soma + (plano.precoCentavos ?? PRECOS[plano.planoId] ?? 0),
    0,
  )
  const distribuicao = ['gratuito', 'pro', 'equipe', 'empresas'].map((id) => ({
    id,
    total: planos.filter((plano) => plano.planoId === id).length,
  }))
  const totalPlanos = Math.max(1, distribuicao.reduce((soma, item) => soma + item.total, 0))
  const serie = serieAtividade(atividade, 30)

  const tiposEvento = Array.from(new Set(eventos.map((evento) => evento.tipo))).sort()
  const eventosPorSeveridade = ['critico', 'alto', 'medio', 'baixo', 'info'].map((id) => ({
    id,
    total: eventos.filter((evento) => evento.severidade === id).length,
  }))
  const eventosPorTipo = tiposEvento
    .map((id) => ({ id, total: eventos.filter((evento) => evento.tipo === id).length }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)
  const eventosPorCategoria = CATEGORIAS_ADMIN.map((categoria) => ({
    id: categoria.id,
    rotulo: categoria.rotulo,
    total: eventos.filter(
      (evento) => (evento.categoria ?? categoriaDoEvento(evento.tipo)) === categoria.id,
    ).length,
  }))
  const maxCategoria = Math.max(1, ...eventosPorCategoria.map((item) => item.total))
  const serieEv = serieEventos(eventos)
  const maxEventosDia = Math.max(1, ...serieEv.map((dia) => dia.total))
  const temEventosDia = serieEv.some((dia) => dia.total > 0)
  const maxSeveridade = Math.max(1, ...eventosPorSeveridade.map((item) => item.total))
  const maxTipo = Math.max(1, ...eventosPorTipo.map((item) => item.total))
  const maxVisitasStatus = Math.max(1, ...visitasPorStatus.map((item) => item.total))
  const maxPapel = Math.max(1, ...usuariosPorPapel.map((item) => item.total))

  const eventosPainel: EventoAuditoria[] = eventos.map((evento) => ({
    id: evento.id,
    quando: dataHora(evento.criadoEm),
    categoria: evento.categoria ?? categoriaDoEvento(evento.tipo),
    tipo: evento.tipo,
    severidade: evento.severidade,
    ipHash: evento.ipHash,
    ipMascara: evento.ipMascara,
    detalhe: evento.detalhe,
  }))
  const categoriasPainel = CATEGORIAS_ADMIN.map((categoria) => ({
    id: categoria.id as string,
    rotulo: categoria.rotulo,
  }))
  const bloqueiosLinhas: BloqueioLinha[] = bloqueios.map((bloqueio) => ({
    ipHash: bloqueio.ipHash,
    ipMascara: bloqueio.ipMascara,
    motivo: bloqueio.motivo,
    criadoPor: bloqueio.criadoPor,
    criadoEmLabel: dataHora(bloqueio.criadoEm),
    expiraLabel: bloqueio.expiraEm ? dataHora(bloqueio.expiraEm) : 'Permanente',
    permanente: !bloqueio.expiraEm,
  }))
  const bloqueiosPermanentes = bloqueiosLinhas.filter((bloqueio) => bloqueio.permanente).length
  const relatosPainel: RelatoLinha[] = relatos.map((relato) => ({
    id: relato.id,
    categoria: relato.categoria,
    categoriaRotulo: rotuloCategoriaRelato(relato.categoria),
    status: relato.status,
    titulo: relato.titulo,
    descricao: relato.descricao,
    pagina: relato.pagina,
    contato: relato.contato,
    autorEmail: relato.autorEmail,
    userAgent: relato.userAgent,
    criadoEmLabel: dataHora(relato.criadoEm),
    emailStatus: relato.emailStatus,
    emailErro: relato.emailErro,
  }))
  const categoriasRelato = CATEGORIAS_RELATO.map((categoria) => ({
    id: categoria as string,
    rotulo: rotuloCategoriaRelato(categoria),
  }))
  const relatosAbertos = relatos.filter(
    (relato) => relato.status === 'novo' || relato.status === 'em-analise',
  ).length
  const usuariosPainel: UsuarioAdminLinha[] = usuariosLista.map((usuario) => ({
    id: usuario.id,
    nome: usuario.nome?.trim() || '(sem nome)',
    email: usuario.email,
    empresa: usuario.empresaNome || '—',
    papel: usuario.papel,
    statusMembro: usuario.statusMembro,
    criadoEmLabel: usuario.criadoEm ? dataHora(usuario.criadoEm.toISOString()) : '—',
    verificado: Boolean(usuario.emailVerificadoEm),
  }))

  const integracoes = [
    { nome: 'Banco de dados', ok: Boolean(process.env.DATABASE_URL), detalhe: 'DATABASE_URL' },
    { nome: 'Storage R2', ok: Boolean(process.env.R2_ACCESS_KEY_ID), detalhe: 'fotos e anexos' },
    { nome: 'Google OAuth', ok: Boolean(process.env.GOOGLE_CLIENT_ID), detalhe: 'login admin' },
    { nome: 'GitHub OAuth', ok: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET), detalhe: 'login admin' },
    { nome: 'E-mail (Resend)', ok: Boolean(process.env.RESEND_API_KEY), detalhe: 'envio de e-mails' },
    { nome: 'Cron', ok: Boolean(process.env.CRON_SECRET), detalhe: 'outbox de e-mails' },
  ]

  const rodape = (
    <>
      <Link href="/configuracoes" className="admin-rail-link" prefetch={false}>
        Configurações do site
      </Link>
      <small>Aparência e idioma seguem as preferências do site.</small>
      <small>{sessao.googleEmail || sessao.githubLogin || 'sessão local'}</small>
      <form action={sairAdmin}>
        <button type="submit" className="admin-rail-sair">Sair</button>
      </form>
    </>
  )

  const topo = (
    <>
      <header className="admin-top">
        <div>
          <p className="admin-kicker">Centro de operações</p>
          <h1>Painel administrativo</h1>
          <p>Acesso restrito, auditado e com bloqueio por IP.</p>
        </div>
        <span className={bancoOk ? 'admin-badge admin-badge-ok' : 'admin-badge admin-badge-erro'}>
          {bancoOk ? 'Banco operacional' : 'Banco indisponível'}
        </span>
      </header>

      {params.ok === 'bloqueado' && (
        <p className="admin-aviso admin-aviso-ok" role="status">IP bloqueado.</p>
      )}
      {params.ok === 'desbloqueado' && (
        <p className="admin-aviso admin-aviso-ok" role="status">IP desbloqueado.</p>
      )}
      {params.erro === 'ip' && (
        <p className="admin-aviso admin-aviso-erro" role="alert">IP ou motivo inválido.</p>
      )}
      {params.ok === 'relato' && (
        <p className="admin-aviso admin-aviso-ok" role="status">Relato atualizado.</p>
      )}
      {params.erro === 'relato' && (
        <p className="admin-aviso admin-aviso-erro" role="alert">Relato não encontrado.</p>
      )}
    </>
  )

  const painelVisao = (
    <>
      <div className="admin-kpis">
        <article className="admin-kpi"><span>Empresas</span><strong>{totalEmpresas ?? '—'}</strong></article>
        <article className="admin-kpi"><span>Usuários</span><strong>{totalUsuarios ?? '—'}</strong></article>
        <article className="admin-kpi"><span>Visitas</span><strong>{totalVisitas ?? '—'}</strong></article>
        <article className="admin-kpi"><span>Laudos entregues</span><strong>{totalLaudos ?? '—'}</strong></article>
        <article className="admin-kpi"><span>Assinaturas</span><strong>{totalAssinaturas ?? '—'}</strong></article>
        <article className="admin-kpi">
          <span>Relatos abertos</span>
          <strong>{relatosAbertos}</strong>
          <small>{relatos.length} no total</small>
        </article>
        <article className="admin-kpi">
          <span>MRR estimado</span>
          <strong>{planosOk ? moeda(mrrCentavos) : '—'}</strong>
          <small>
            {planosOk
              ? `${pagos.length} assinatura(s) paga(s)`
              : 'Tabela de planos não aplicada'}
          </small>
        </article>
      </div>

      <div className="admin-grid admin-grid-chart">
        <AtividadeChart serie={serie} periodoInicial={periodoInicial} />

        <section className="admin-card">
          <header><h2>Planos</h2><span>{planosOk ? `${planos.length} organização(ões)` : 'indisponível'}</span></header>
          {planosOk ? (
            <div className="admin-plan-list">
              {distribuicao.map((item) => (
                <div key={item.id}>
                  <span>{item.id}</span>
                  <strong>{item.total}</strong>
                  <div className="admin-plan-track">
                    <span style={{ width: `${(item.total / totalPlanos) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="admin-vazio">
              A tabela de planos ainda não foi aplicada neste banco (migração 0019).
            </p>
          )}
          <p className="admin-nota">
            MRR estimado pelos preços cadastrados; não é receita conciliada.
          </p>
        </section>
      </div>

      <div className="admin-grid">
        <section className="admin-card">
          <header><h2>Saúde do sistema</h2></header>
          <ul className="admin-check-list">
            <li className={bancoOk ? 'is-ok' : 'is-erro'}>
              <span>{bancoOk ? '✓' : '×'}</span> Banco de dados {bancoOk ? 'respondendo' : 'indisponível'}
            </li>
            {integracoes.map((item) => (
              <li key={item.nome} className={item.ok ? 'is-ok' : 'is-pendente'}>
                <span>{item.ok ? '✓' : '·'}</span> {item.nome} <small>({item.detalhe})</small>
              </li>
            ))}
          </ul>
        </section>

        <section className="admin-card">
          <header>
            <h2>Últimos eventos</h2>
            <Link href="/admin?aba=auditoria" prefetch={false}>Ver tudo</Link>
          </header>
          {eventos.length === 0 ? (
            <p className="admin-vazio">Nenhum evento registrado ainda.</p>
          ) : (
            <ul className="admin-event-list">
              {eventos.slice(0, 6).map((evento) => (
                <li key={evento.id}>
                  <span className={`admin-sev admin-sev-${evento.severidade}`} />
                  <div><strong>{evento.tipo}</strong><small>{evento.detalhe}</small></div>
                  <time>{dataHora(evento.criadoEm)}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="admin-card">
        <header><h2>Usuários recentes</h2></header>
        {recentes.length === 0 ? (
          <p className="admin-vazio">Nenhum usuário disponível.</p>
        ) : (
          <table className="admin-table">
            <thead><tr><th>E-mail</th><th>Papel</th></tr></thead>
            <tbody>
              {recentes.map((usuario) => (
                <tr key={usuario.email}><td>{usuario.email}</td><td>{usuario.papel}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )

  const painelApis = (
    <div className="admin-grid">
      <section className="admin-card">
        <header><h2>Integrações e configuração</h2></header>
        <ul className="admin-check-list">
          {integracoes.map((item) => (
            <li key={item.nome} className={item.ok ? 'is-ok' : 'is-pendente'}>
              <span>{item.ok ? '✓' : '·'}</span> {item.nome} <small>({item.detalhe})</small>
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-card">
        <header><h2>Saúde</h2></header>
        <p className={bancoOk ? 'admin-status-ok' : 'admin-status-erro'}>
          {bancoOk ? 'Banco de dados respondendo.' : 'Banco de dados indisponível.'}
        </p>
        <p className="admin-nota">
          O painel não exibe valores de secrets; apenas se a integração está configurada.
        </p>
      </section>
    </div>
  )

  const painelTecnico = (
    <div className="admin-grid">
      <section className="admin-card">
        <header><h2>Eventos por severidade</h2><span>{eventos.length} total</span></header>
        <div className="admin-bars">
          {eventosPorSeveridade.map((item) => (
            <div key={item.id} className="admin-bars-row">
              <span>{item.id}</span>
              <strong>{item.total}</strong>
              <div className="admin-bars-track">
                <i style={{ width: `${(item.total / maxSeveridade) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="admin-card">
        <header><h2>Eventos por tipo</h2><span>top {eventosPorTipo.length}</span></header>
        {eventosPorTipo.length === 0 ? (
          <p className="admin-vazio">Sem eventos registrados.</p>
        ) : (
          <div className="admin-bars">
            {eventosPorTipo.map((item) => (
              <div key={item.id} className="admin-bars-row">
                <span>{item.id}</span>
                <strong>{item.total}</strong>
                <div className="admin-bars-track">
                  <i style={{ width: `${(item.total / maxTipo) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="admin-card">
        <header><h2>Eventos por categoria</h2><span>tentativas e acessos</span></header>
        <div className="admin-bars">
          {eventosPorCategoria.map((item) => (
            <div key={item.id} className="admin-bars-row">
              <span title={item.rotulo}>{item.rotulo}</span>
              <strong>{item.total}</strong>
              <div className="admin-bars-track">
                <i style={{ width: `${(item.total / maxCategoria) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="admin-card">
        <header><h2>Eventos por dia</h2><span>últimos 14 dias</span></header>
        {temEventosDia ? (
          <div
            className="admin-chart"
            style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
            role="img"
            aria-label="Eventos administrativos por dia nos últimos 14 dias"
          >
            {serieEv.map((dia, indice) => (
              <div className="admin-chart-col" key={dia.rotulo} title={`${dia.rotulo}: ${dia.total} evento(s)`}>
                <div className="admin-chart-bars">
                  <span className="admin-chart-bar is-evento" style={{ height: `${Math.max(2, (dia.total / maxEventosDia) * 100)}%` }} />
                </div>
                {(indice % 2 === 0 || indice === serieEv.length - 1) && <small>{dia.rotulo}</small>}
              </div>
            ))}
          </div>
        ) : (
          <p className="admin-vazio">Sem eventos nos últimos 14 dias.</p>
        )}
      </section>
      <section className="admin-card">
        <header><h2>Visitas e usuários</h2></header>
        <div className="admin-mini-chart">
          <h3>Visitas por status</h3>
          {visitasPorStatus.length === 0 ? (
            <p className="admin-vazio">Sem visitas.</p>
          ) : (
            <div className="admin-bars">
              {visitasPorStatus.map((item) => (
                <div key={item.id} className="admin-bars-row">
                  <span>{item.id}</span>
                  <strong>{item.total}</strong>
                  <div className="admin-bars-track">
                    <i style={{ width: `${(item.total / maxVisitasStatus) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="admin-mini-chart">
          <h3>Usuários por papel</h3>
          {usuariosPorPapel.length === 0 ? (
            <p className="admin-vazio">Sem usuários.</p>
          ) : (
            <div className="admin-bars">
              {usuariosPorPapel.map((item) => (
                <div key={item.id} className="admin-bars-row">
                  <span>{item.id}</span>
                  <strong>{item.total}</strong>
                  <div className="admin-bars-track">
                    <i style={{ width: `${(item.total / maxPapel) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      <section className="admin-card">
        <header><h2>Runtime e build</h2></header>
        <dl className="admin-tech">
          <div><dt>Node</dt><dd>{process.version}</dd></div>
          <div><dt>Plataforma</dt><dd>{process.platform}/{process.arch}</dd></div>
          <div><dt>Ambiente</dt><dd>{ambiente}</dd></div>
          <div><dt>Commit</dt><dd>{commit}</dd></div>
          <div><dt>Uptime</dt><dd>{Math.floor(inicioSegundos / 60)}m {inicioSegundos % 60}s</dd></div>
          <div><dt>Memória RSS</dt><dd>{memoriaMb} MB</dd></div>
        </dl>
      </section>
      <section className="admin-card">
        <header><h2>Banco e migrações</h2></header>
        <dl className="admin-tech">
          <div><dt>Status</dt><dd>{bancoOk ? 'online' : 'offline'}</dd></div>
          <div><dt>Latência SELECT 1</dt><dd>{dbLatenciaMs === null ? '—' : `${dbLatenciaMs} ms`}</dd></div>
          <div><dt>Última migração</dt><dd>{ultimaMigracao}</dd></div>
        </dl>
      </section>
      <section className="admin-card">
        <header><h2>Sessão admin</h2></header>
        <dl className="admin-tech">
          <div><dt>Fatores</dt><dd>{sessao.fatores.join(' + ') || '—'}</dd></div>
          <div><dt>Expira</dt><dd>{dataHora(new Date(sessao.exp * 1000).toISOString())}</dd></div>
          <div><dt>IP (mascarado)</dt><dd>{ipMascarado}</dd></div>
          <div><dt>Hash do IP</dt><dd><code>{sessao.ipHash.slice(0, 16)}…</code></dd></div>
        </dl>
      </section>
      <section className="admin-card">
        <header><h2>Store e requisição</h2></header>
        <dl className="admin-tech">
          <div><dt>Store</dt><dd><code>{process.env.ADMIN_STORE_DIR?.trim() ? process.env.ADMIN_STORE_DIR : 'Postgres'}</code></dd></div>
          <div><dt>Eventos</dt><dd>{eventos.length}</dd></div>
          <div><dt>Bloqueios</dt><dd>{bloqueios.length} ({bloqueiosPermanentes} permanente(s))</dd></div>
          <div><dt>Host</dt><dd>{host}</dd></div>
          <div><dt>User-Agent</dt><dd>{agente}</dd></div>
        </dl>
      </section>
    </div>
  )

  const paineis = {
    visao: painelVisao,
    usuarios: (
      <UsuariosPanel usuarios={usuariosPainel} limite={LIMITE_USUARIOS_ADMIN} />
    ),
    relatos: (
      <RelatosPanel
        relatos={relatosPainel}
        categorias={categoriasRelato}
        iniciais={{
          q: busca,
          categoria: filtroCategoria,
          status: filtroStatusRelato,
        }}
      />
    ),
    ips: <BloqueiosPanel bloqueios={bloqueiosLinhas} buscaInicial={busca} />,
    apis: painelApis,
    tecnico: painelTecnico,
    auditoria: (
      <AuditoriaPanel
        eventos={eventosPainel}
        categorias={categoriasPainel}
        tipos={tiposEvento}
        bloqueados={bloqueios.map((bloqueio) => bloqueio.ipHash)}
        iniciais={{
          q: busca,
          tipo: filtroTipo,
          categoria: filtroCategoria,
          severidade: filtroSeveridade,
        }}
      />
    ),
  }

  return (
    <AdminShell
      abas={ABAS}
      inicial={aba}
      marca={<MarcaLaudo />}
      rodape={rodape}
      topo={topo}
      paineis={paineis}
    />
  )
}

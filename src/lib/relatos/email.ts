import type { EmailRelatoStatus, Relato } from './store'

const ROTULOS_CATEGORIA: Record<Relato['categoria'], string> = {
  erro: 'Erro',
  melhoria: 'Melhoria',
  reclamacao: 'Reclamação',
  outro: 'Outro',
}

export function destinoRelatos(): string {
  return (
    process.env.RELATOS_EMAIL?.trim() ||
    process.env.EMAIL_PERMITIDO?.trim() ||
    'macedoartur1250@gmail.com'
  ).toLowerCase()
}

export function rotuloCategoriaRelato(categoria: Relato['categoria']): string {
  return ROTULOS_CATEGORIA[categoria]
}

const MAPA_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escaparHtml(valor: string): string {
  return valor.replace(/[&<>"']/g, (caractere) => MAPA_HTML[caractere] ?? caractere)
}

function formatarData(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export type PayloadAgenteRelato = {
  schema: 'laudo-rapido.feedback.v1'
  id: string
  received_at: string
  channel: 'site_feedback' | 'account_deletion'
  category: 'bug' | 'improvement' | 'complaint' | 'other'
  priority_hint: 'high' | 'medium' | 'low'
  status: Relato['status']
  page: string | null
  title: string
  description: string
  reporter: {
    email: string | null
    contact: string | null
    tenant_id: string | null
    user_agent: string | null
  }
  triage: {
    summary: string
    needs_reply: boolean
    suggested_actions: string[]
  }
}

const CATEGORIA_AGENTE: Record<Relato['categoria'], PayloadAgenteRelato['category']> = {
  erro: 'bug',
  melhoria: 'improvement',
  reclamacao: 'complaint',
  outro: 'other',
}

const PRIORIDADE_AGENTE: Record<Relato['categoria'], PayloadAgenteRelato['priority_hint']> = {
  erro: 'high',
  melhoria: 'medium',
  reclamacao: 'high',
  outro: 'low',
}

const ACOES_AGENTE: Record<Relato['categoria'], string[]> = {
  erro: ['reproduzir_na_pagina', 'verificar_logs_eventos_admin', 'responder_com_status'],
  melhoria: ['avaliar_impacto', 'registrar_backlog', 'responder_quando_aplicavel'],
  reclamacao: ['priorizar_resposta', 'revisar_experiencia', 'verificar_logs_eventos_admin'],
  outro: ['triagem_manual', 'responder_quando_aplicavel'],
}

/**
 * Monta o payload compacto e determinístico que vai na segunda parte do
 * e-mail. A chave `triage` dá ao agente um ponto de partida sem depender de
 * interpretar HTML ou texto livre.
 */
export function montarPayloadAgenteRelato(relato: Relato): PayloadAgenteRelato {
  const pagina = relato.pagina || null
  return {
    schema: 'laudo-rapido.feedback.v1',
    id: relato.id,
    received_at: relato.criadoEm,
    channel: relato.titulo.startsWith('[Exclusão de conta]') ? 'account_deletion' : 'site_feedback',
    category: CATEGORIA_AGENTE[relato.categoria],
    priority_hint: PRIORIDADE_AGENTE[relato.categoria],
    status: relato.status,
    page: pagina,
    title: relato.titulo,
    description: relato.descricao,
    reporter: {
      email: relato.autorEmail || null,
      contact: relato.contato || null,
      tenant_id: relato.empresaId || null,
      user_agent: relato.userAgent || null,
    },
    triage: {
      summary: `${rotuloCategoriaRelato(relato.categoria)}${pagina ? ` em ${pagina}` : ''}: ${relato.titulo}`,
      needs_reply: Boolean(relato.contato || relato.autorEmail),
      suggested_actions: ACOES_AGENTE[relato.categoria],
    },
  }
}

export function montarMensagemRelato(relato: Relato): {
  para: string
  assunto: string
  corpoHtml: string
  corpoTexto: string
  corpoAgente: string
  agente: PayloadAgenteRelato
} {
  const tipo = rotuloCategoriaRelato(relato.categoria)
  const assunto = `[LaudoRápido · ${tipo}] ${relato.titulo}`.slice(0, 180)
  const contato = relato.contato || relato.autorEmail || 'não informado'
  const pagina = relato.pagina || 'não informada'
  const descricao = escaparHtml(relato.descricao).replace(/\r?\n/g, '<br>')
  const autor = relato.autorEmail || 'não informado'
  const agente = montarPayloadAgenteRelato(relato)
  const corpoAgente = JSON.stringify(agente, null, 2)

  const corpoTexto = [
    `Novo relato recebido pelo site do LaudoRápido.`,
    '',
    '=== PARA HUMANOS ===',
    `Protocolo: ${relato.id}`,
    `Tipo: ${tipo}`,
    `Assunto: ${relato.titulo}`,
    `Página: ${pagina}`,
    `Autor: ${autor}`,
    `Contato para retorno: ${contato}`,
    `Recebido em: ${formatarData(relato.criadoEm)}`,
    `E-mail de notificação: ${relato.emailStatus}`,
    '',
    'Descrição:',
    relato.descricao,
    '',
    `User-Agent: ${relato.userAgent || 'não informado'}`,
    '',
    '=== AGENT_FEEDBACK_V1 (machine-readable) ===',
    corpoAgente,
    '=== END_AGENT_FEEDBACK_V1 ===',
  ].join('\n')

  const corpoHtml = `
    <div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.65;color:#1B1526;max-width:640px">
      <h2 style="margin:0 0 4px;font-size:20px">Novo relato pelo site</h2>
      <p style="margin:0 0 18px;color:#5F5770;font-size:13px">LaudoRápido · ${escaparHtml(tipo)}</p>
      <table style="border-collapse:collapse;width:100%;font-size:13px">
        <tr><td style="padding:6px 10px 6px 0;color:#5F5770;white-space:nowrap">Protocolo</td><td style="padding:6px 0"><code>${escaparHtml(relato.id)}</code></td></tr>
        <tr><td style="padding:6px 10px 6px 0;color:#5F5770">Assunto</td><td style="padding:6px 0"><strong>${escaparHtml(relato.titulo)}</strong></td></tr>
        <tr><td style="padding:6px 10px 6px 0;color:#5F5770">Página</td><td style="padding:6px 0">${escaparHtml(pagina)}</td></tr>
        <tr><td style="padding:6px 10px 6px 0;color:#5F5770">Autor</td><td style="padding:6px 0">${escaparHtml(autor)}</td></tr>
        <tr><td style="padding:6px 10px 6px 0;color:#5F5770">Contato</td><td style="padding:6px 0">${escaparHtml(contato)}</td></tr>
        <tr><td style="padding:6px 10px 6px 0;color:#5F5770">Recebido em</td><td style="padding:6px 0">${escaparHtml(formatarData(relato.criadoEm))}</td></tr>
      </table>
      <h3 style="margin:20px 0 6px;font-size:14px">Descrição</h3>
      <p style="margin:0;font-size:13px">${descricao}</p>
      <hr style="margin:20px 0;border:0;border-top:1px solid #E5DDF2">
      <p style="margin:0;color:#5F5770;font-size:11px">User-Agent: ${escaparHtml(relato.userAgent || 'não informado')}</p>
      <section data-agent-feedback="v1" style="margin-top:22px;padding:14px;background:#F5F1FA;border:1px solid #E5DDF2;border-radius:10px">
        <h3 style="margin:0 0 4px;font-size:14px;color:#1B1526">Para agentes — AGENT_FEEDBACK_V1</h3>
        <p style="margin:0 0 10px;color:#5F5770;font-size:12px">Bloco JSON estruturado para triagem automática. O conteúdo acima continua sendo a versão para leitura humana.</p>
        <pre style="margin:0;padding:12px;background:#FFFFFF;border:1px solid #E5DDF2;border-radius:8px;font-size:11px;line-height:1.5;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere">${escaparHtml(corpoAgente)}</pre>
      </section>
    </div>
  `.trim()

  return { para: destinoRelatos(), assunto, corpoHtml, corpoTexto, corpoAgente, agente }
}

type ResultadoEnvio = { status: EmailRelatoStatus; erro?: string }

function erroCurto(erro: unknown): string {
  const mensagem = erro instanceof Error ? erro.message : String(erro)
  return mensagem.slice(0, 300)
}

/**
 * Entrega o relato por e-mail. Ordem: webhook dedicado (Make/n8n) →
 * webhook transacional existente → Resend. Sem provedor configurado o relato
 * continua salvo no site e o status fica "nao-configurado" para o admin ver.
 */
export async function enviarRelatoPorEmail(relato: Relato): Promise<ResultadoEnvio> {
  const mensagem = montarMensagemRelato(relato)
  const webhook =
    process.env.RELATOS_EMAIL_WEBHOOK_URL?.trim() || process.env.EMAIL_WEBHOOK_URL?.trim()

  if (webhook) {
    try {
      const resposta = await fetch(webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          para: mensagem.para,
          assunto: mensagem.assunto,
          corpo: mensagem.corpoHtml,
          texto: mensagem.corpoTexto,
          corpoAgente: mensagem.corpoAgente,
          agente: mensagem.agente,
          link: '',
          tipo: 'relato',
          relato: {
            id: relato.id,
            categoria: relato.categoria,
            titulo: relato.titulo,
            pagina: relato.pagina,
            autorEmail: relato.autorEmail,
            contato: relato.contato,
            criadoEm: relato.criadoEm,
          },
        }),
        signal: AbortSignal.timeout(8000),
      })
      if (!resposta.ok) {
        return { status: 'falhou', erro: `Webhook respondeu ${resposta.status}.` }
      }
      return { status: 'enviado' }
    } catch (erro) {
      return { status: 'falhou', erro: `Webhook: ${erroCurto(erro)}` }
    }
  }

  const resend = process.env.RESEND_API_KEY?.trim()
  if (resend) {
    try {
      const resposta = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${resend}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RELATOS_EMAIL_FROM?.trim() || 'LaudoRápido <onboarding@resend.dev>',
          to: [mensagem.para],
          subject: mensagem.assunto,
          html: mensagem.corpoHtml,
          text: mensagem.corpoTexto,
        }),
        signal: AbortSignal.timeout(8000),
      })
      if (!resposta.ok) {
        return { status: 'falhou', erro: `Resend respondeu ${resposta.status}.` }
      }
      return { status: 'enviado' }
    } catch (erro) {
      return { status: 'falhou', erro: `Resend: ${erroCurto(erro)}` }
    }
  }

  return { status: 'nao-configurado' }
}

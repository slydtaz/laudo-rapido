'use server'

import { headers } from 'next/headers'
import { z } from 'zod'

import { ipAdmin } from '@/lib/admin/ip'
import { registrarEventoAdmin } from '@/lib/admin/store'
import { exigirAcesso } from '@/lib/auth/acesso'
import { enviarRelatoPorEmail, rotuloCategoriaRelato } from '@/lib/relatos/email'
import {
  atualizarEmailRelato,
  criarRelato,
  listarRelatos,
  type CategoriaRelato,
} from '@/lib/relatos/store'
import type { EstadoRelato } from '@/lib/relatos/tipos'

const LIMITE_JANELA_MS = 15 * 60 * 1000
const LIMITE_ENVIOS_JANELA = 5
const LIMITE_ENVIOS_HORA = 15

const enviosPorChave = new Map<string, number[]>()

function dentroDoLimite(chave: string): boolean {
  const agora = Date.now()
  const recentes = (enviosPorChave.get(chave) ?? []).filter(
    (instante) => agora - instante < LIMITE_JANELA_MS,
  )
  if (recentes.length >= LIMITE_ENVIOS_JANELA) return false
  recentes.push(agora)
  enviosPorChave.set(chave, recentes)
  return true
}

const esquemaRelato = z.object({
  categoria: z.enum(['erro', 'melhoria', 'reclamacao', 'outro']),
  titulo: z.string().trim().min(3).max(120),
  descricao: z.string().trim().min(10).max(4000),
  pagina: z.string().trim().max(200),
  contato: z
    .string()
    .trim()
    .max(160)
    .refine((valor) => !valor || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)),
})

export async function enviarRelato(
  _estadoAnterior: EstadoRelato,
  formData: FormData,
): Promise<EstadoRelato> {
  try {
    // Honeypot: robôs preenchem o campo invisível; fingimos sucesso sem gravar.
    if (String(formData.get('site') || '').trim()) {
      return { ok: true, codigo: 'ok', protocolo: '—' }
    }

    const cabecalhos = await headers()
    const valores: Record<string, string> = {}
    for (const chave of ['cookie', 'x-forwarded-for', 'x-real-ip', 'host', 'user-agent']) {
      const valor = cabecalhos.get(chave)
      if (valor) valores[chave] = valor
    }
    const req = new Request('http://localhost/feedback', { headers: valores })
    const acesso = await exigirAcesso(req)
    if (!acesso) return { ok: false, codigo: 'sessao' }

    const resultado = esquemaRelato.safeParse({
      categoria: String(formData.get('categoria') || ''),
      titulo: String(formData.get('titulo') || ''),
      descricao: String(formData.get('descricao') || ''),
      pagina: String(formData.get('pagina') || '').slice(0, 200),
      contato: String(formData.get('contato') || ''),
    })
    if (!resultado.success) return { ok: false, codigo: 'validacao' }

    if (!dentroDoLimite(acesso.email)) return { ok: false, codigo: 'limite' }
    try {
      const relatos = await listarRelatos(500)
      const desde = Date.now() - 60 * 60 * 1000
      const naUltimaHora = relatos.filter(
        (relato) =>
          relato.autorEmail === acesso.email &&
          new Date(relato.criadoEm).getTime() > desde,
      ).length
      if (naUltimaHora >= LIMITE_ENVIOS_HORA) return { ok: false, codigo: 'limite' }
    } catch {
      // Sem leitura do store, o limite em memória ainda protege.
    }

    const dados = resultado.data
    const ip = ipAdmin(req)
    const relato = await criarRelato({
      categoria: dados.categoria as CategoriaRelato,
      titulo: dados.titulo,
      descricao: dados.descricao,
      pagina: dados.pagina,
      contato: dados.contato || null,
      autorEmail: acesso.email,
      empresaId: acesso.empresaId,
      userAgent: (cabecalhos.get('user-agent') || '').slice(0, 180),
      emailStatus: 'pendente',
    })

    const envio = await enviarRelatoPorEmail(relato)
    if (envio.status !== 'pendente') {
      await atualizarEmailRelato(relato.id, envio.status, envio.erro)
    }

    await registrarEventoAdmin({
      tipo: 'relato-recebido',
      categoria: 'relatos',
      severidade: envio.status === 'enviado' ? 'info' : 'baixo',
      ip,
      detalhe: `${rotuloCategoriaRelato(relato.categoria)} · ${relato.titulo.slice(0, 100)}`,
    })

    return {
      ok: true,
      codigo: 'ok',
      protocolo: relato.id,
      emailStatus: envio.status,
    }
  } catch {
    return { ok: false, codigo: 'falha' }
  }
}

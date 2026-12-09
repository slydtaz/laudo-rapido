'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import Icon from '@/components/Icon'
import type { ConvitePublico } from '@/lib/organizacao/convites'

export default function ConviteAceite({
  token,
  convite,
  autenticado,
}: {
  token: string
  convite: ConvitePublico
  autenticado: boolean
}) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (convite.status !== 'pendente') {
    return (
      <div className="convite-estado">
        <Icon name="lock-keyhole" size={20} />
        <div>
          <strong>Este convite não está mais disponível</strong>
          <p>Status: {convite.status}. Peça um novo convite ao responsável pela organização.</p>
        </div>
      </div>
    )
  }

  async function sairERecarregar() {
    await fetch('/api/v1/auth/logout', { method: 'POST' })
    window.location.reload()
  }

  async function aceitar() {
    if (enviando) return
    setEnviando(true)
    setErro('')

    try {
      const resposta = await fetch(`/api/v1/convites/${encodeURIComponent(token)}/aceitar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(convite.precisaConta ? { nome, senha } : {}),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        erro?: string
        precisaLogin?: boolean
        precisaConta?: boolean
        empresaId?: string
        sessaoCriada?: boolean
      }

      if (corpo.precisaLogin) {
        router.push(`/login?next=${encodeURIComponent(`/convite/${token}`)}`)
        return
      }

      if (!resposta.ok) {
        throw new Error(corpo.erro ?? 'Não foi possível aceitar o convite.')
      }

      if (!corpo.sessaoCriada && corpo.empresaId) {
        await fetch(`/api/v1/organizacoes/${corpo.empresaId}/ativar`, { method: 'POST' })
      }

      router.push('/visitas')
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível aceitar o convite.')
    } finally {
      setEnviando(false)
    }
  }

  const precisaSair = autenticado && convite.precisaConta
  const precisaEntrar = !autenticado && !convite.precisaConta

  return (
    <div className="convite-acoes">
      {precisaSair ? (
        <>
          <div className="convite-estado">
            <Icon name="user-round" size={20} />
            <div>
              <strong>Este convite é para um e-mail sem conta</strong>
              <p>Saia da conta atual para criar a conta convidada e aceitar o convite.</p>
            </div>
          </div>
          <button
            type="button"
            className="product-button"
            onClick={() => void sairERecarregar()}
          >
            Sair e usar este convite
          </button>
        </>
      ) : !autenticado && convite.precisaConta ? (
        <>
          <label className="org-campo">
            <span>Seu nome</span>
            <input
              type="text"
              value={nome}
              autoComplete="name"
              placeholder="Como você quer ser chamado"
              onChange={(evento) => setNome(evento.target.value)}
            />
          </label>
          <label className="org-campo">
            <span>Crie uma senha</span>
            <input
              type="password"
              value={senha}
              autoComplete="new-password"
              placeholder="Mínimo de 8 caracteres"
              onChange={(evento) => setSenha(evento.target.value)}
            />
          </label>
          <button
            type="button"
            className="product-button product-button-primary"
            onClick={() => void aceitar()}
            disabled={enviando || nome.trim().length === 0 || senha.length < 8}
          >
            <Icon name="user-plus" size={16} />
            {enviando ? 'Criando conta…' : 'Criar conta e aceitar'}
          </button>
        </>
      ) : precisaEntrar ? (
        <>
          <div className="convite-estado">
            <Icon name="lock-keyhole" size={20} />
            <div>
              <strong>Entre para aceitar</strong>
              <p>
                Use a conta {convite.emailMascarado ?? 'convidada'} para confirmar o vínculo com a
                organização.
              </p>
            </div>
          </div>
          <Link
            href={`/login?next=${encodeURIComponent(`/convite/${token}`)}`}
            className="product-button product-button-primary"
          >
            <Icon name="arrow-right" size={16} />
            Entrar para aceitar
          </Link>
        </>
      ) : (
        <button
          type="button"
          className="product-button product-button-primary"
          onClick={() => void aceitar()}
          disabled={enviando}
        >
          <Icon name="check" size={16} />
          {enviando ? 'Aceitando…' : 'Aceitar convite'}
        </button>
      )}

      {erro && (
        <p className="convite-erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}

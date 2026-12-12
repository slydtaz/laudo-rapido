'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

import Icon from '@/components/Icon'

export default function AceiteCodigo({ autenticado }: { autenticado: boolean }) {
  const router = useRouter()
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function aceitar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    setEnviando(true)
    setErro('')

    try {
      const resposta = await fetch('/api/v1/convites/aceitar-codigo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        erro?: string
        empresaId?: string
      }

      if (resposta.status === 401) {
        router.push('/login?next=%2Fconvite%2Fcodigo')
        return
      }
      if (!resposta.ok) {
        throw new Error(corpo.erro ?? 'Código inválido ou expirado.')
      }

      if (corpo.empresaId) {
        await fetch(`/api/v1/organizacoes/${corpo.empresaId}/ativar`, { method: 'POST' })
      }
      router.push('/visitas')
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Código inválido ou expirado.')
    } finally {
      setEnviando(false)
    }
  }

  if (!autenticado) {
    return (
      <div className="convite-acoes">
        <div className="convite-estado">
          <Icon name="lock-keyhole" size={20} />
          <div>
            <strong>Entre para usar o código</strong>
            <p>O código precisa de uma conta autenticada para criar o vínculo.</p>
          </div>
        </div>
        <Link
          href="/login?next=%2Fconvite%2Fcodigo"
          className="product-button product-button-primary"
        >
          <Icon name="arrow-right" size={16} />
          Entrar e usar o código
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={aceitar} className="convite-acoes">
      <label className="org-campo">
        <span>Código de 6 caracteres</span>
        <input
          type="text"
          value={codigo}
          onChange={(evento) =>
            setCodigo(evento.target.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6))
          }
          required
          maxLength={6}
          autoComplete="one-time-code"
          placeholder="ABC123"
          className="auth-codigo-input"
        />
      </label>

      <button
        type="submit"
        className="product-button product-button-primary"
        disabled={enviando || codigo.length !== 6}
      >
        <Icon name="user-plus" size={16} />
        {enviando ? 'Aceitando…' : 'Aceitar convite'}
      </button>

      {erro && (
        <p className="convite-erro" role="alert">
          {erro}
        </p>
      )}
    </form>
  )
}

'use client'

import Link from 'next/link'
import { useState } from 'react'

import Icon from '@/components/Icon'

export default function ImportarModelo({ token }: { token: string }) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvo, setSalvo] = useState(false)
  const proximo = `/m/${encodeURIComponent(token)}`

  async function salvar() {
    if (enviando || salvo) return
    setErro(null)
    setEnviando(true)
    try {
      const resposta = await fetch(`/api/v1/modelos/importar/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
      const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string }
      if (resposta.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(proximo)}`
        return
      }
      if (!resposta.ok) {
        throw new Error(corpo.erro ?? 'Não foi possível salvar o modelo.')
      }
      setSalvo(true)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o modelo.')
    } finally {
      setEnviando(false)
    }
  }

  if (salvo) {
    return (
      <section className="product-card" role="status">
        <p>
          <strong>Modelo salvo na sua conta.</strong> Você já pode usar, editar, compartilhar ou excluir
          este modelo na sua biblioteca.
        </p>
        <div className="product-actions" style={{ marginTop: 12 }}>
          <Link href="/modelos" className="product-button product-button-primary">
            <Icon name="blocks" size={16} /> Ver meus modelos
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="product-card">
      <h2>Salvar este modelo na sua conta</h2>
      <p className="product-help">
        Uma cópia do modelo será adicionada à sua biblioteca. Você poderá editar os campos, compartilhar
        por link ou excluir quando quiser. É preciso estar logado.
      </p>
      {erro && (
        <p role="alert" className="product-disabled-note" style={{ marginTop: 12 }}>
          {erro}
        </p>
      )}
      <div className="product-actions" style={{ marginTop: 14 }}>
        <button
          type="button"
          className="product-button product-button-primary"
          onClick={() => void salvar()}
          disabled={enviando}
        >
          <Icon name="plus" size={16} />
          {enviando ? 'Salvando…' : 'Salvar na minha conta'}
        </button>
        <Link
          href={`/login?next=${encodeURIComponent(proximo)}`}
          className="product-button"
        >
          Entrar
        </Link>
        <Link href="/registro" className="product-button">
          Criar conta grátis
        </Link>
      </div>
    </section>
  )
}

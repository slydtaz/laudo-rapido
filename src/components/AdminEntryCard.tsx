'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import Icon from '@/components/Icon'

/**
 * Card pequeno e discreto na home. Ele só aparece para a conta do dono
 * (e-mail ou GitHub na allowlist do admin); abrir o link não autentica nada.
 */
export default function AdminEntryCard() {
  const [admin, setAdmin] = useState(false)

  useEffect(() => {
    let ativo = true
    void fetch('/api/v1/conta/admin', { cache: 'no-store' })
      .then(async (resposta) => {
        if (!resposta.ok) return null
        return (await resposta.json()) as { admin?: boolean }
      })
      .then((dados) => {
        if (ativo && dados?.admin) setAdmin(true)
      })
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [])

  if (!admin) return null

  return (
    <section className="home-admin-card" aria-label="Administração">
      <span className="home-admin-icon" aria-hidden="true">
        <Icon name="shield-check" size={18} />
      </span>
      <div className="home-admin-copy">
        <strong>Painel administrativo</strong>
        <p>Acesso restrito com Google, GitHub e senha.</p>
      </div>
      <Link
        href="/api/v1/conta/admin/entrada"
        prefetch={false}
        className="btn btn-soft home-admin-action"
      >
        Abrir admin
        <Icon name="arrow-right" size={14} />
      </Link>
    </section>
  )
}

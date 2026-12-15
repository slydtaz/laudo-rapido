'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createContext, useContext, useMemo, type ReactNode } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon from '@/components/Icon'

export type PapelOrganizacao = 'proprietario' | 'admin' | 'colaborador' | 'leitor'

export const PAPEL_ROTULO: Record<PapelOrganizacao, string> = {
  proprietario: 'Proprietário',
  admin: 'Administrador',
  colaborador: 'Colaborador',
  leitor: 'Leitor',
}

type ContextoOrganizacao = {
  empresaId: string
  nome: string
  papel: PapelOrganizacao
  email: string
  usuarioNome: string
  logoUrl: string | null
  emailAlertas: string | null
}

const Contexto = createContext<ContextoOrganizacao | null>(null)

export function useOrganizacao(): ContextoOrganizacao {
  const valor = useContext(Contexto)
  if (!valor) throw new Error('useOrganizacao precisa estar dentro de OrganizacaoShell')
  return valor
}

function iniciais(nome: string): string {
  return (
    nome
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0]?.toLocaleUpperCase('pt-BR') ?? '')
      .join('') || 'LR'
  )
}

const ABAS = [
  { id: 'visao', label: 'Visão geral', href: '/organizacao', icon: 'layout-dashboard' as const },
  { id: 'pessoas', label: 'Pessoas', href: '/organizacao/pessoas', icon: 'users' as const },
  { id: 'convites', label: 'Convites', href: '/organizacao/convites', icon: 'user-plus' as const },
  { id: 'propostas', label: 'Propostas', href: '/organizacao/propostas', icon: 'file-check' as const },
  { id: 'atividade', label: 'Atividade', href: '/organizacao/atividade', icon: 'clock-3' as const },
  { id: 'papeis', label: 'Papéis', href: '/organizacao/papeis', icon: 'shield-check' as const },
  { id: 'configuracoes', label: 'Ajustes', href: '/organizacao/configuracoes', icon: 'sliders-horizontal' as const },
]

export default function OrganizacaoShell({
  empresaId,
  nome,
  papel,
  email,
  usuarioNome,
  logoUrl,
  emailAlertas,
  children,
}: ContextoOrganizacao & { children: ReactNode }) {
  const pathname = usePathname()
  const ativo = useMemo(() => {
    const encontradas = ABAS.filter(
      (aba) => pathname === aba.href || pathname.startsWith(`${aba.href}/`),
    ).sort((a, b) => b.href.length - a.href.length)
    return encontradas[0]?.id ?? 'visao'
  }, [pathname])
  const podeGerir = papel === 'proprietario' || papel === 'admin'
  const naAreaDeConvites = pathname === '/organizacao/convites'

  return (
    <Contexto.Provider value={{ empresaId, nome, papel, email, usuarioNome, logoUrl, emailAlertas }}>
      <main className="product-page org-page">
        <header className="org-header">
          <div className="org-identidade">
            <span className="org-avatar" aria-hidden="true">
              {logoUrl ? <img src={logoUrl} alt="" /> : iniciais(nome)}
            </span>
            <div className="org-identidade-copia">
              <p className="product-eyebrow">Organização ativa</p>
              <h1>{nome}</h1>
              <p>
                Você é <strong>{PAPEL_ROTULO[papel]}</strong> nesta organização · {usuarioNome}
              </p>
            </div>
          </div>
          <div className="product-actions">
            <Link href="/organizacoes" className="product-button">
              <Icon name="layers-3" size={16} /> Organizações
            </Link>
            {podeGerir && !naAreaDeConvites ? (
              <Link href="/organizacao/convites" className="product-button product-button-primary">
                <Icon name="user-plus" size={16} /> Convidar pessoas
              </Link>
            ) : (
              <Link href="/organizacao/pessoas" className="product-button">
                <Icon name="users" size={16} /> Ver pessoas
              </Link>
            )}
          </div>
        </header>

        <AbasAnimadas
          className="org-abas"
          ariaLabel="Áreas da organização"
          ativo={ativo}
          aoSelecionar={() => undefined}
          itens={ABAS}
          navegacao
        />

        <div className="org-conteudo">
          <div key={pathname} className="org-conteudo-painel">
            {children}
          </div>
        </div>
      </main>
    </Contexto.Provider>
  )
}

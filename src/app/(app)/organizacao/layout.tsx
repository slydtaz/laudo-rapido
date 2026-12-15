import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import OrganizacaoShell from '@/components/organizacao/OrganizacaoShell'
import { exigirAcesso } from '@/lib/auth/acesso'
import { lerPerfil } from '@/lib/auth/conta'
import { papelDoUsuario } from '@/lib/organizacao/service'

export default async function LayoutOrganizacao({ children }: { children: ReactNode }) {
  const cabecalhos = await headers()
  const cookie = cabecalhos.get('cookie')
  const req = new Request('http://localhost', cookie ? { headers: { cookie } } : undefined)
  const acesso = await exigirAcesso(req)
  if (!acesso) redirect('/em-desenvolvimento')

  const [perfil, papel] = await Promise.all([
    lerPerfil(acesso.usuarioId, acesso.empresaId),
    papelDoUsuario(acesso.usuarioId, acesso.empresaId),
  ])
  if (!perfil || !papel) redirect('/em-desenvolvimento')

  return (
    <OrganizacaoShell
      empresaId={perfil.empresaId}
      nome={perfil.empresa}
      papel={papel}
      email={perfil.email}
      usuarioNome={perfil.nome || perfil.email}
      logoUrl={perfil.logoUrl}
      emailAlertas={perfil.emailAlertas}
    >
      {children}
    </OrganizacaoShell>
  )
}

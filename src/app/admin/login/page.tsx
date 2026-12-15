import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import {
  baseUrlAdmin,
  fatoresAdmin,
  githubAdminConfig,
  googleAdminConfig,
} from '@/lib/admin/config'
import { verificarEntradaAdmin } from '@/lib/admin/entrada'
import {
  faltamFatores,
  lerPendenteAdmin,
  lerSessaoAdmin,
} from '@/lib/admin/sessao'
import type { FatorAdmin } from '@/lib/admin/token'

import { entrarComSenha } from './acoes'

const NOMES: Record<FatorAdmin, string> = {
  google: 'Google',
  github: 'GitHub',
  senha: 'Senha do admin',
  local: 'Modo local',
}

const ERROS: Record<string, string> = {
  google: 'Não foi possível concluir o login com Google.',
  github: 'Não foi possível concluir o login com GitHub.',
  senha: 'Senha incorreta.',
  limite: 'Muitas tentativas. Aguarde alguns minutos.',
  bloqueado: 'Acesso bloqueado para este IP.',
  ip: 'A sessão não confere com este IP. Entre novamente.',
}

export default async function LoginAdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    github?: string
    google?: string
    senha?: string
    erro?: string
    acesso?: string
  }>
}) {
  const params = await searchParams
  const sessao = await lerSessaoAdmin()
  if (sessao && faltamFatores(sessao.fatores).length === 0) redirect('/admin')

  const pendente = await lerPendenteAdmin()
  if (!sessao && !pendente && !verificarEntradaAdmin(params.acesso)) notFound()

  const fatores = pendente?.fatores ?? []
  const sessaoParcial = sessao && faltamFatores(sessao.fatores).length > 0 ? sessao.fatores : null
  const googleOk = params.google === 'ok' && fatores.includes('google')
  const githubOk = params.github === 'ok' && fatores.includes('github')
  const senhaOk = params.senha === 'ok' && fatores.includes('senha')
  const erro = params.erro ? ERROS[params.erro] : null
  const google = googleAdminConfig()
  const github = githubAdminConfig()
  const temSenha = Boolean(
    process.env.ADMIN_PASSWORD_HASH_B64?.trim() || process.env.ADMIN_PASSWORD_HASH?.trim(),
  )
  const exigidos = fatoresAdmin()

  return (
    <main className="admin-login">
      <section className="admin-login-card" aria-labelledby="admin-login-titulo">
        <p className="admin-kicker">LaudoRápido · acesso restrito</p>
        <h1 id="admin-login-titulo">Painel administrativo</h1>
        <p className="admin-login-copy">
          Entre com os fatores exigidos. O acesso é limitado às contas autorizadas e
          registrado para auditoria.
        </p>

        {googleOk && (
          <p className="admin-aviso admin-aviso-ok" role="status">
            Google conectado. Continue pelos fatores restantes.
          </p>
        )}
        {githubOk && (
          <p className="admin-aviso admin-aviso-ok" role="status">
            GitHub conectado. Continue pelos fatores restantes.
          </p>
        )}
        {senhaOk && (
          <p className="admin-aviso admin-aviso-ok" role="status">
            Senha confirmada. Continue pelos fatores restantes.
          </p>
        )}
        {erro && (
          <p className="admin-aviso admin-aviso-erro" role="alert">
            {erro}
          </p>
        )}
        {sessaoParcial && (
          <p className="admin-aviso" role="status">
            Sessão admin detectada ({sessaoParcial.join(' + ')}), mas ainda faltam fatores.
          </p>
        )}

        <ol className="admin-steps">
          {exigidos.map((fator) => {
            const feito = fatores.includes(fator)
            const indisponivel =
              (fator === 'github' && !github) ||
              (fator === 'google' && !google) ||
              (fator === 'senha' && !temSenha)
            return (
              <li key={fator} className={feito ? 'admin-step is-done' : 'admin-step'}>
                <span className="admin-step-check" aria-hidden="true">
                  {feito ? '✓' : '·'}
                </span>
                <span>
                  <strong>{NOMES[fator]}</strong>
                  <small>
                    {feito
                      ? 'Concluído'
                      : indisponivel
                        ? 'Aguardando configuração'
                        : 'Pendente'}
                  </small>
                </span>
              </li>
            )
          })}
        </ol>

        {exigidos.includes('google') && (
          <>
            {google ? (
              <a className="admin-btn admin-btn-primary" href="/api/v1/admin/auth/google">
                {fatores.includes('google') ? 'Reconectar Google' : 'Entrar com Google'}
              </a>
            ) : (
              <p className="admin-nota">
                O OAuth do Google ainda não está configurado. Preencha
                <code> GOOGLE_CLIENT_ID </code> e <code> GOOGLE_CLIENT_SECRET </code>.
              </p>
            )}
          </>
        )}

        {exigidos.includes('github') ? (
          <>
            {github ? (
              <a className="admin-btn admin-btn-primary" href="/api/v1/admin/auth/github">
                {fatores.includes('github') ? 'Reconectar GitHub' : 'Entrar com GitHub'}
              </a>
            ) : (
              <p className="admin-nota">
                O OAuth do GitHub ainda não está configurado. Preencha
                <code> GITHUB_CLIENT_ID </code> e <code> GITHUB_CLIENT_SECRET </code>.
              </p>
            )}
          </>
        ) : (
          <>
            <button type="button" className="admin-btn admin-btn-secundario" disabled>
              GitHub OAuth não configurado
            </button>
            <p className="admin-nota">
              Preencha <code>GITHUB_CLIENT_ID</code> e <code>GITHUB_CLIENT_SECRET</code> no
              <code> .env.local </code> para ativar o fator GitHub.
            </p>
          </>
        )}

        {exigidos.includes('senha') && (
          <>
            {temSenha ? (
              <form action={entrarComSenha} className="admin-senha-form">
                <label htmlFor="admin-senha">Senha do admin</label>
                <input
                  id="admin-senha"
                  name="senha"
                  type="password"
                  autoComplete="current-password"
                  minLength={12}
                  required
                />
                <button type="submit" className="admin-btn admin-btn-secundario">
                  Confirmar senha
                </button>
              </form>
            ) : (
              <p className="admin-nota">
                O hash da senha do admin não está configurado. Rode
                <code> scripts/admin-senha.ps1 </code>.
              </p>
            )}
          </>
        )}

        <p className="admin-nota">
          Nenhuma sessão de admin é criada até todos os fatores exigidos estarem
          concluídos.
        </p>

        <footer className="admin-login-footer">
          <Link href="/">Voltar ao app</Link>
          <span>{baseUrlAdmin()}</span>
        </footer>
      </section>
    </main>
  )
}

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'

import Icon from '@/components/Icon'
import { useToast } from '@/components/ToastProvider'
import { useT } from '@/lib/i18n/useT'
import { PAPEL_ROTULO, useOrganizacao } from './OrganizacaoShell'

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean).slice(0, 2)
  return partes.map((parte) => parte[0]?.toLocaleUpperCase('pt-BR') ?? '').join('') || 'LR'
}

function lerDataUrl(arquivo: File): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(String(leitor.result))
    leitor.onerror = () => rejeitar(leitor.error)
    leitor.readAsDataURL(arquivo)
  })
}

export default function OrganizacaoConfiguracoes() {
  const { nome, papel, email, usuarioNome, logoUrl, emailAlertas } = useOrganizacao()
  const podeGerir = papel === 'proprietario' || papel === 'admin'
  const t = useT()
  const router = useRouter()
  const { avisar } = useToast()
  const [logo, setLogo] = useState(logoUrl)
  const [salvandoLogo, setSalvandoLogo] = useState(false)
  const [emailAlerta, setEmailAlerta] = useState(emailAlertas ?? '')
  const [salvandoAlerta, setSalvandoAlerta] = useState(false)
  const logoRef = useRef<HTMLInputElement>(null)

  async function alterarLogo(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!arquivo || !podeGerir) return
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type) ||
      arquivo.size > 2 * 1024 * 1024
    ) {
      avisar(t('fotoErro'), 'erro')
      return
    }

    setSalvandoLogo(true)
    try {
      const dataUrl = await lerDataUrl(arquivo)
      const resposta = await fetch('/api/v1/organizacao/logo', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        logoUrl?: string
        erro?: string
      }
      if (!resposta.ok || !corpo.logoUrl) {
        throw new Error(corpo.erro ?? t('fotoErro'))
      }
      setLogo(corpo.logoUrl)
      window.dispatchEvent(new Event('laudo:perfil-atualizado'))
      router.refresh()
      avisar(t('fotoSalva'), 'info')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : t('fotoErro'), 'erro')
    } finally {
      setSalvandoLogo(false)
    }
  }

  async function removerLogo() {
    if (!podeGerir) return
    setSalvandoLogo(true)
    try {
      const resposta = await fetch('/api/v1/organizacao/logo', { method: 'DELETE' })
      if (!resposta.ok) throw new Error(t('fotoErro'))
      setLogo(null)
      window.dispatchEvent(new Event('laudo:perfil-atualizado'))
      router.refresh()
      avisar(t('fotoSalva'), 'info')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : t('fotoErro'), 'erro')
    } finally {
      setSalvandoLogo(false)
    }
  }

  async function salvarEmailAlertas(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!podeGerir || salvandoAlerta) return
    setSalvandoAlerta(true)
    try {
      const resposta = await fetch('/api/v1/organizacao/alertas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailAlerta.trim() || null }),
      })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        emailAlertas?: string | null
        erro?: string
      }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível salvar o e-mail de alertas.')
      setEmailAlerta(corpo.emailAlertas ?? '')
      avisar('E-mail de alertas salvo.', 'info')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível salvar o e-mail de alertas.', 'erro')
    } finally {
      setSalvandoAlerta(false)
    }
  }

  return (
    <>
      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Identidade da organização</h2>
            <p>
              Dados usados no seletor de organização e nos convites. A logo e o e-mail de alertas
              podem ser alterados por proprietário ou administrador; nome, convites e auditoria entram
              com o backend de organizações.
            </p>
          </div>
          <span className="product-status product-status-muted">
            {podeGerir ? 'Logo e alertas editáveis' : 'Somente leitura'}
          </span>
        </div>

        <div className="org-logo-editor">
          <span className="org-avatar org-avatar-logo" aria-hidden="true">
            {logo ? <img src={logo} alt="" /> : iniciais(nome)}
          </span>
          <div className="org-logo-editor-copy">
            <strong>Logo da organização</strong>
            <small>
              {podeGerir
                ? t('logoAjuda')
                : 'Somente proprietário ou administrador pode alterar a logo.'}
            </small>
            {podeGerir && (
              <div className="org-logo-editor-acoes">
                <input
                  ref={logoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(evento) => void alterarLogo(evento)}
                />
                <button
                  type="button"
                  className="product-button"
                  disabled={salvandoLogo}
                  onClick={() => logoRef.current?.click()}
                >
                  <Icon name="camera" size={15} />
                  {salvandoLogo ? t('carregando') : t('logoAlterar')}
                </button>
                {logo && (
                  <button
                    type="button"
                    className="product-button"
                    disabled={salvandoLogo}
                    onClick={() => void removerLogo()}
                  >
                    {t('logoRemover')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <dl className="org-config-lista">
          <div>
            <dt>Nome da organização</dt>
            <dd>{nome}</dd>
            <small>Definido no cadastro da conta. Não é o nome do seu perfil.</small>
          </div>
          <div>
            <dt>Seu perfil nesta organização</dt>
            <dd>{usuarioNome}</dd>
            <small>{email}</small>
          </div>
          <div>
            <dt>Seu papel</dt>
            <dd>{PAPEL_ROTULO[papel]}</dd>
            <small>{podeGerir ? 'Pode gerenciar pessoas e convites quando a API existir.' : 'Acesso de consulta e trabalho, sem gestão de pessoas.'}</small>
          </div>
        </dl>

        <form className="org-alertas-form" onSubmit={(evento) => void salvarEmailAlertas(evento)}>
          <div className="org-alertas-copy">
            <strong>E-mail de alertas</strong>
            <small>
              Endereço que receberá avisos de laudos e outras movimentações da organização.
              {!podeGerir && ' Somente proprietário ou administrador pode alterar.'}
            </small>
          </div>
          <div className="org-alertas-linha">
            <label className="org-campo">
              <span>E-mail que recebe alertas</span>
              <input
                type="email"
                value={emailAlerta}
                readOnly={!podeGerir}
                onChange={(evento) => setEmailAlerta(evento.target.value)}
                maxLength={254}
                placeholder="alertas@empresa.com"
              />
            </label>
            {podeGerir && (
              <button
                type="submit"
                className="product-button product-button-primary"
                disabled={salvandoAlerta}
              >
                {salvandoAlerta ? 'Salvando…' : 'Salvar e-mail'}
              </button>
            )}
          </div>
        </form>

        <div className="org-config-acoes">
          <Link href="/conta" className="product-button">
            <Icon name="user-round" size={16} /> Editar meu perfil
          </Link>
          <Link href="/configuracoes" className="product-button">
            <Icon name="sliders-horizontal" size={16} /> Preferências do aplicativo
          </Link>
        </div>
      </section>

      <div className="org-config-grade">
        <section className="product-card">
          <div className="product-section-heading">
            <div>
              <h2>Padrões de entrada</h2>
              <p>O que acontece quando alguém aceita um convite.</p>
            </div>
            <span className="product-status product-status-muted">Planejado</span>
          </div>
          <ul className="org-lista-check org-lista-planejado">
            <li><Icon name="clock-3" size={15} /> Papel inicial padrão: Colaborador.</li>
            <li><Icon name="clock-3" size={15} /> Prioridade inicial: Média.</li>
            <li><Icon name="clock-3" size={15} /> Convites expiram em 7 dias.</li>
          </ul>
          <p className="product-help">
            Estes padrões serão configuráveis por proprietário e administrador. Hoje são apenas
            referência de desenho; nenhum convite é criado.
          </p>
        </section>

        <section className="product-card">
          <div className="product-section-heading">
            <div>
              <h2>Privacidade e retenção</h2>
              <p>Regras que precisam de decisão explícita, não de um botão solto.</p>
            </div>
            <span className="product-status product-status-muted">Planejado</span>
          </div>
          <ul className="org-lista-check org-lista-planejado">
            <li><Icon name="clock-3" size={15} /> Retenção de laudos entregues.</li>
            <li><Icon name="clock-3" size={15} /> Exportação de dados da organização.</li>
            <li><Icon name="clock-3" size={15} /> Exclusão com período de carência.</li>
          </ul>
          <p className="product-help">
            Nenhuma dessas ações está disponível nesta versão. Elas exigem backend, confirmação e
            registro de auditoria.
          </p>
        </section>
      </div>

      <section className="product-card org-zona-risco">
        <div className="product-section-heading">
          <div>
            <h2>Zona de risco</h2>
            <p>Ações irreversíveis ficam separadas e desabilitadas até existir backend com auditoria.</p>
          </div>
          <span className="product-status product-status-muted">Indisponível</span>
        </div>
        <div className="org-zona-acoes">
          <div>
            <strong>Sair desta organização</strong>
            <small>Remove o seu vínculo. O último proprietário ativo não pode sair.</small>
          </div>
          <button
            type="button"
            className="product-button"
            disabled
            title="A saída de organização será habilitada com o backend de memberships."
          >
            Sair da organização
          </button>
        </div>
        <div className="org-zona-acoes">
          <div>
            <strong>Excluir organização</strong>
            <small>Apaga o espaço, laudos, pastas e convites. Exige confirmação e período de carência.</small>
          </div>
          <button
            type="button"
            className="product-button product-button-danger"
            disabled
            title="A exclusão de organização será habilitada com o backend de memberships."
          >
            Excluir organização
          </button>
        </div>
      </section>

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="info" size={17} /></span>
        <div>
          <strong>Preferências pessoais ficam em outro lugar</strong>
          <p>
            Tema, idioma, movimento e densidade são deste aparelho e continuam em Configurações. A
            organização não sobrescreve essas escolhas.
          </p>
        </div>
      </aside>
    </>
  )
}

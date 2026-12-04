import Link from 'next/link'
import Icon from '@/components/Icon'

type SecurityScreen = 'authenticator' | 'email' | 'devices' | 'recovery'

const SECURITY_NAV = [
  { href: '/conta/seguranca/autenticador', label: 'Autenticador', screen: 'authenticator' },
  { href: '/conta/seguranca/email', label: 'E-mail', screen: 'email' },
  { href: '/conta/seguranca/dispositivos', label: 'Dispositivos', screen: 'devices' },
  { href: '/conta/seguranca/recuperacao', label: 'Recuperação', screen: 'recovery' },
] as const

function Header({ title, description }: { title: string; description: string }) {
  return (
    <header className="account-flow-heading">
      <div className="account-flow-heading-copy">
        <p className="account-flow-eyebrow">Minha conta / Segurança</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <Link href="/conta/seguranca" className="product-button account-flow-back">
        <Icon name="arrow-right" size={15} /> Visão geral
      </Link>
    </header>
  )
}

function SubNavigation({ current }: { current: SecurityScreen }) {
  return (
    <nav className="account-flow-nav" aria-label="Páginas de segurança" data-active-index={SECURITY_NAV.findIndex((item) => item.screen === current)}>
      {SECURITY_NAV.map((item) => (
        <Link
          key={item.screen}
          href={item.href}
          className="account-flow-nav-link"
          aria-current={current === item.screen ? 'page' : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}

function PreviewNotice() {
  return (
    <aside className="account-flow-notice" role="note">
      <Icon name="info" size={17} />
      <p><strong>Prévia visual.</strong> Nenhum código, segredo, sessão ou alteração de segurança está conectado ao servidor nesta etapa.</p>
    </aside>
  )
}

function Authenticator() {
  return (
    <>
      <div className="account-flow-stepper" aria-label="Etapas de configuração do autenticador">
        <span className="is-current"><b>1</b> Instalar</span><i />
        <span><b>2</b> Conectar</span><i />
        <span><b>3</b> Confirmar</span>
      </div>
      <section className="account-flow-card account-flow-two-column">
        <div className="account-flow-copy">
          <span className="account-flow-icon"><Icon name="shield-check" size={22} /></span>
          <h2>Adicione uma camada extra de proteção</h2>
          <p>Um aplicativo autenticador gera códigos temporários mesmo sem conexão. O método real deve ser configurado no servidor e confirmado antes de ser usado no login.</p>
          <ol className="account-flow-list">
            <li>Instale um autenticador confiável no seu celular.</li>
            <li>O servidor criará um segredo exclusivo e exibirá um QR Code temporário.</li>
            <li>Você confirma o primeiro código para concluir a ativação.</li>
          </ol>
        </div>
        <div className="account-flow-qr-placeholder" aria-label="Área reservada para QR Code real">
          <div className="account-flow-qr-mark"><Icon name="blocks" size={36} /></div>
          <strong>QR Code indisponível na prévia</strong>
          <p>O QR Code real será gerado pelo servidor após criar um segredo TOTP único.</p>
        </div>
        <div className="account-flow-footer">
          <p>Não escaneie códigos de demonstração. Segredos TOTP nunca devem ser exibidos novamente depois da configuração.</p>
          <button type="button" className="product-button product-button-primary" disabled>Ativar autenticador (backend pendente)</button>
        </div>
      </section>
    </>
  )
}

function EmailFactor() {
  return (
    <section className="account-flow-card">
      <div className="account-flow-copy">
        <span className="account-flow-icon"><Icon name="lock-keyhole" size={22} /></span>
        <h2>Use o endereço verificado como segundo fator</h2>
        <p>O código de uso único precisa expirar rapidamente, ser validado no servidor, ter limite de tentativas e nunca ser registrado em logs.</p>
      </div>
      <div className="account-flow-status-row">
        <div><span className="account-flow-label">Destino cadastrado</span><strong>E-mail verificado da conta</strong><small>O endereço completo não é mostrado nesta prévia.</small></div>
        <span className="account-flow-pill is-pending">Não configurado</span>
      </div>
      <div className="account-flow-field">
        <label htmlFor="email-factor-code">Código temporário</label>
        <input id="email-factor-code" className="product-input" inputMode="numeric" autoComplete="one-time-code" placeholder="O código aparecerá aqui" disabled />
        <small>Campo ilustrativo. Nenhum código será enviado.</small>
      </div>
      <div className="account-flow-footer">
        <p>O e-mail também precisa ser confirmado por um fluxo separado antes de servir como fator de recuperação.</p>
        <button type="button" className="product-button product-button-primary" disabled>Enviar código (backend pendente)</button>
      </div>
    </section>
  )
}

function Devices() {
  return (
    <>
      <section className="account-flow-card">
        <div className="account-flow-section-heading"><div><h2>Dispositivos de exemplo e sessões</h2><p>Exemplos de como os acessos ativos serão apresentados.</p></div><span className="account-flow-pill">Dados fictícios</span></div>
        <div className="account-flow-device">
          <span className="account-flow-icon"><Icon name="layers-3" size={20} /></span>
          <div><strong>Navegador neste computador</strong><p>São Paulo, Brasil · atividade recente de demonstração</p><small>Dispositivo atual · exemplo fictício</small></div>
          <span className="account-flow-pill is-current">Atual</span>
        </div>
        <div className="account-flow-device">
          <span className="account-flow-icon"><Icon name="user-round" size={20} /></span>
          <div><strong>Celular Android</strong><p>Localização indisponível · último acesso ilustrativo</p><small>Exemplo de sessão, não representa um dispositivo real</small></div>
          <button type="button" className="product-button" disabled>Encerrar</button>
        </div>
      </section>
      <div className="account-flow-footer account-flow-footer-standalone">
        <p>Encerrar uma sessão deve revogar o token no servidor e invalidar refresh tokens relacionados.</p>
        <button type="button" className="product-button product-button-danger" disabled>Encerrar outras sessões (backend pendente)</button>
      </div>
    </>
  )
}

function Recovery() {
  return (
    <section className="account-flow-card">
      <div className="account-flow-copy">
        <span className="account-flow-icon"><Icon name="lock-keyhole" size={22} /></span>
        <h2>Tenha uma alternativa caso perca o autenticador</h2>
        <p>Códigos de recuperação devem ser gerados uma única vez, armazenados como hash e invalidados depois do uso. Nunca devem ficar disponíveis em uma página comum da conta.</p>
      </div>
      <div className="account-flow-recovery-preview" aria-label="Exemplo visual sem códigos reais">
        <span>••••-••••</span><span>••••-••••</span><span>••••-••••</span><span>••••-••••</span>
        <small>Prévia ilustrativa: nenhum código real é exibido.</small>
      </div>
      <div className="account-flow-footer">
        <p>Ao regenerar, todos os códigos anteriores devem deixar de funcionar. A confirmação deve exigir reautenticação.</p>
        <button type="button" className="product-button product-button-primary" disabled>Gerar códigos (backend pendente)</button>
      </div>
    </section>
  )
}

export default function AccountSecurityExtra({ screen }: { screen: SecurityScreen }) {
  const copy = {
    authenticator: ['Aplicativo autenticador', 'Configure TOTP para proteger o acesso com um código temporário.'],
    email: ['Verificação por e-mail', 'Use um código de uso único como método adicional, com expiração e proteção contra abuso.'],
    devices: ['Dispositivos e sessões', 'Revise acessos ativos e entenda como a revogação será apresentada.'],
    recovery: ['Códigos de recuperação', 'Prepare uma forma segura de recuperar o acesso sem expor segredos na interface.'],
  } as const
  const [title, description] = copy[screen]

  return (
    <main className="account-flow-page">
      <Header title={title} description={description} />
      <SubNavigation current={screen} />
      <PreviewNotice />
      {screen === 'authenticator' && <Authenticator />}
      {screen === 'email' && <EmailFactor />}
      {screen === 'devices' && <Devices />}
      {screen === 'recovery' && <Recovery />}
    </main>
  )
}

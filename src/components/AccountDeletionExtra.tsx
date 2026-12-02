import Link from 'next/link'
import Icon from '@/components/Icon'

type DeletionScreen = 'review' | 'confirm'

function Header({ title, description, step }: { title: string; description: string; step: number }) {
  return (
    <>
      <header className="account-flow-heading">
        <div className="account-flow-heading-copy">
          <p className="account-flow-eyebrow">Minha conta / Exclusão</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <Link href="/conta/excluir" className="product-button account-flow-back">
          <Icon name="arrow-left" size={15} /> Visão geral
        </Link>
      </header>
      <div className="account-flow-stepper" aria-label="Etapas para solicitar a exclusão">
        <span className={step === 1 ? 'is-current' : 'is-complete'}><b>1</b> Revisar dados</span><i />
        <span className={step === 2 ? 'is-current' : ''}><b>2</b> Confirmar identidade</span><i />
        <span><b>3</b> Pedido no servidor</span>
      </div>
    </>
  )
}

function Review() {
  return (
    <>
      <section className="account-flow-danger">
        <span className="account-flow-danger-icon"><Icon name="alert-triangle" size={20} /></span>
        <div><h2>Não é apenas apagar um perfil</h2><p>Uma exclusão segura precisa separar seus dados dos registros que pertencem a outros membros, tratar retenções legais e resolver a propriedade do workspace antes de qualquer remoção.</p></div>
      </section>
      <section className="account-flow-card">
        <div className="account-flow-section-heading"><div><h2>Revisar dados e responsabilidades</h2><p>Inventário do que o backend deverá avaliar antes de aceitar o pedido.</p></div><span className="account-flow-pill">Prévia</span></div>
        <div className="account-flow-inventory">
          <div><span className="account-flow-icon"><Icon name="user-round" size={19} /></span><div><strong>Perfil e credenciais</strong><p>Dados de perfil, métodos de login e sessões vinculadas.</p></div><span className="account-flow-pill">Verificar</span></div>
          <div><span className="account-flow-icon"><Icon name="file-text" size={19} /></span><div><strong>Laudos e anexos</strong><p>Documentos próprios, anexos e exportação antes do encerramento.</p></div><span className="account-flow-pill">Verificar</span></div>
          <div><span className="account-flow-icon"><Icon name="users" size={19} /></span><div><strong>Workspace e equipe</strong><p>Propriedade, membros ativos, convites e dados compartilhados.</p></div><span className="account-flow-pill is-warning">Atenção</span></div>
          <div><span className="account-flow-icon"><Icon name="shield-check" size={19} /></span><div><strong>Registros e retenção</strong><p>Logs de auditoria e informações que possam exigir retenção.</p></div><span className="account-flow-pill">Verificar</span></div>
        </div>
        <div className="account-flow-footer">
          <p>A exportação real não está implementada e nenhum dado foi consultado nesta tela.</p>
          <button type="button" className="product-button" disabled><Icon name="download" size={15} /> Exportar dados (backend pendente)</button>
        </div>
      </section>
      <section className="account-flow-card">
        <h2>Antes da confirmação</h2>
        <ul className="account-flow-list">
          <li>Transfira a propriedade de workspaces que tenham outros membros.</li>
          <li>Baixe documentos e anexos que você precise guardar.</li>
          <li>Confira períodos de retenção e obrigações contratuais aplicáveis.</li>
        </ul>
        <div className="account-flow-footer">
          <p>Avançar nesta prévia não envia pedido e não altera sua conta.</p>
          <Link href="/conta/excluir/confirmar" className="product-button product-button-primary product-button-pushable">Ir para confirmação <Icon name="arrow-right" size={15} /></Link>
        </div>
      </section>
    </>
  )
}

function Confirm() {
  return (
    <>
      <section className="account-flow-danger">
        <span className="account-flow-danger-icon"><Icon name="shield-alert" size={20} /></span>
        <div><h2>Confirmação de identidade é obrigatória</h2><p>Não basta digitar uma frase no navegador. O servidor precisa validar a sessão e solicitar uma prova recente de posse da conta.</p></div>
      </section>
      <section className="account-flow-card">
        <h2>Etapas que serão exigidas</h2>
        <div className="account-flow-checklist">
          <div><b>01</b><span><strong>Reautenticar</strong><small>Confirmar a senha ou o provedor de login novamente.</small></span></div>
          <div><b>02</b><span><strong>Confirmar MFA</strong><small>Validar TOTP, e-mail ou método de recuperação habilitado.</small></span></div>
          <div><b>03</b><span><strong>Resolver workspaces</strong><small>Transferir a propriedade ou encerrar membros e recursos conforme a política.</small></span></div>
          <div><b>04</b><span><strong>Revisar retenção</strong><small>Informar o que será eliminado, anonimizado ou mantido por obrigação legal.</small></span></div>
        </div>
        <div className="account-flow-disabled-panel">
          <strong>Fluxo ainda não conectado</strong>
          <p>A reautenticação e MFA ainda não estão conectados. Não informe sua senha ou códigos nesta prévia.</p>
        </div>
        <div className="account-flow-footer">
          <Link href="/conta/excluir/revisao" className="product-button">Voltar à revisão</Link>
          <button type="button" className="product-button product-button-danger" disabled>Solicitar exclusão (backend pendente)</button>
        </div>
      </section>
    </>
  )
}

export default function AccountDeletionExtra({ screen }: { screen: DeletionScreen }) {
  const isReview = screen === 'review'
  return (
    <main className="account-flow-page account-flow-delete">
      <Header
        title={isReview ? 'Revisar dados e responsabilidades' : 'Confirmar exclusão da conta'}
        description={isReview ? 'Veja o que precisa ser exportado, transferido ou mantido antes do encerramento.' : 'A etapa final exige reautenticação, MFA e uma revisão de retenção no servidor.'}
        step={isReview ? 1 : 2}
      />
      <aside className="account-flow-notice" role="note">
        <Icon name="info" size={17} />
        <p><strong>Prévia sem operação real.</strong> Nenhum pedido de exclusão será criado e nenhum dado será removido.</p>
      </aside>
      {isReview ? <Review /> : <Confirm />}
    </main>
  )
}

import Link from 'next/link'

import Icon from '@/components/Icon'

const MEMBERS = [
  { name: 'Artur responsável', email: 'responsavel@exemplo.com', role: 'Proprietário', status: 'Ativo', initials: 'AR' },
  { name: 'Marina Costa', email: 'marina@exemplo.com', role: 'Administradora do workspace', status: 'Ativa', initials: 'MC' },
  { name: 'Rafael Lima', email: 'rafael@exemplo.com', role: 'Colaborador', status: 'Ativo', initials: 'RL' },
  { name: 'Ana Souza', email: 'ana@exemplo.com', role: 'Somente leitura', status: 'Convite pendente', initials: 'AS' },
]

export default function WorkspaceDesign() {
  return (
    <main className="product-page">
      <header className="product-page-header">
        <div><p className="product-eyebrow">Minha conta · organização</p><h1>Equipe e workspace</h1><p>Veja quem pertence ao espaço de trabalho e entenda os níveis de acesso.</p></div>
        <div className="product-actions"><Link href="/conta" className="product-button">Voltar à conta</Link><button type="button" className="product-button product-button-primary" disabled><Icon name="user-plus" size={16} /> Convidar membro</button></div>
      </header>
      <aside className="product-notice" role="note"><span className="product-notice-icon"><Icon name="info" size={17} /></span><div><strong>Prévia de organização</strong><p>Os membros e estados abaixo são fictícios. Convites, troca de papéis e transferência de propriedade exigem RBAC e auditoria no servidor.</p></div></aside>
      <section className="product-stats"><div className="product-stat"><strong>04</strong><span>Membros de exemplo</span></div><div className="product-stat"><strong>01</strong><span>Convite pendente</span></div><div className="product-stat"><strong>Equipe</strong><span>Tipo de workspace</span></div></section>
      <section className="product-card">
        <div className="product-section-heading"><div><h2>LaudoRápido · Workspace de demonstração</h2><p>Permissões da organização, separadas da administração global da plataforma.</p></div><span className="product-status product-status-muted">Prévia</span></div>
        <div className="product-workspace-members">
          {MEMBERS.map((member) => <div className="product-workspace-member" key={member.email}>
            <span className="product-avatar">{member.initials}</span>
            <div className="product-workspace-identity"><strong>{member.name}</strong><small>{member.email}</small></div>
            <span className="product-workspace-role">{member.role}</span>
            <span className={member.status === 'Convite pendente' ? 'product-status product-status-muted' : 'product-status'}>{member.status}</span>
            <button type="button" className="product-icon-button" aria-label={'Opções de ' + member.name} disabled><Icon name="more-horizontal" size={17} /></button>
          </div>)}
        </div>
      </section>
      <section className="product-card">
        <h2>Entenda os papéis</h2>
        <div className="product-role-explainer"><span className="product-card-icon"><Icon name="crown" size={18} /></span><div><strong>Proprietário</strong><p>Responsável pelo workspace, seus membros e transferência de propriedade.</p></div></div>
        <div className="product-role-explainer"><span className="product-card-icon"><Icon name="users" size={18} /></span><div><strong>Administrador do workspace</strong><p>Gerencia pessoas e documentos somente dentro da própria organização.</p></div></div>
        <div className="product-role-explainer"><span className="product-card-icon"><Icon name="file-check" size={18} /></span><div><strong>Colaborador e leitura</strong><p>Permissões específicas para criar, editar, consultar ou baixar laudos.</p></div></div>
        <div className="product-disabled-note">Administrador da plataforma é um papel separado. Não deve ser concedido por pertencer à allowlist nem por ser administrador de um workspace.</div>
      </section>
    </main>
  )
}

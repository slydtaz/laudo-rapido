'use client'

import Link from 'next/link'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'

import Icon from '@/components/Icon'

type Screen = 'share' | 'inbox' | 'templates' | 'templateEditor' | 'attachments'

const SAMPLE_REPORTS = [
  { id: 'LR-2026-0147', title: 'Inspeção preventiva', owner: 'Marina Costa', date: '30 nov 2026', permission: 'Leitura e download', state: 'Disponível' },
  { id: 'LR-2026-0142', title: 'Relatório de manutenção', owner: 'Equipe técnica', date: '26 nov 2026', permission: 'Leitura', state: 'Disponível' },
  { id: 'LR-2026-0138', title: 'Registro de visita', owner: 'Rafael Lima', date: '21 nov 2026', permission: 'Colaboração', state: 'Atualizado' },
]

const SAMPLE_TEMPLATES = [
  { id: 'tecnico', title: 'Relatório técnico', description: 'Inspeção, visita, evidências e conclusão.', fields: 8, updated: '02 dez 2026' },
  { id: 'ocorrencia', title: 'Registro de ocorrência', description: 'Fatos, pessoas envolvidas, cronologia e anexos.', fields: 11, updated: '28 nov 2026' },
  { id: 'entrega', title: 'Termo de entrega', description: 'Itens, condições, responsável e aceite.', fields: 6, updated: '24 nov 2026' },
]

function Header({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <header className="product-page-header">
      <div>
        <p className="product-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <div className="product-actions">{action}</div>}
    </header>
  )
}

function Notice() {
  return (
    <aside className="product-notice" role="note">
      <span className="product-notice-icon"><Icon name="info" size={17} /></span>
      <div>
        <strong>Prévia conectada ao fluxo visual</strong>
        <p>As interações locais funcionam, mas envio, pesquisa de usuários, persistência e permissões reais aguardam as APIs seguras do backend.</p>
      </div>
    </aside>
  )
}

export default function LaudosExtras({ screen }: { screen: Screen }) {
  const [email, setEmail] = useState('')
  const [recipients, setRecipients] = useState<string[]>([])
  const [permission, setPermission] = useState('Leitura')
  const [expiry, setExpiry] = useState('7 dias')
  const [inboxTab, setInboxTab] = useState<'recebidos' | 'enviados'>('recebidos')
  const [modelTitle, setModelTitle] = useState('Novo modelo de laudo')
  const [modelDescription, setModelDescription] = useState('')
  const [fields, setFields] = useState([
    { id: 1, label: 'Identificação do responsável', type: 'Texto curto', required: true },
    { id: 2, label: 'Data e horário', type: 'Data e hora', required: true },
    { id: 3, label: 'Descrição dos fatos', type: 'Texto longo', required: true },
  ])
  const [files, setFiles] = useState<File[]>([])
  const [filter, setFilter] = useState('Todos')

  function adicionarDestinatario(value = email) {
    const normalized = value.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || recipients.includes(normalized)) return
    setRecipients((current) => [...current, normalized])
    setEmail('')
  }

  const reports = useMemo(() => {
    if (inboxTab === 'recebidos') return SAMPLE_REPORTS
    return [
      { id: 'LR-2026-0146', title: 'Relato de ocorrência', owner: 'Ana Souza', date: '28 nov 2026', permission: 'Leitura', state: 'Expira em 7 dias' },
      { id: 'LR-2026-0141', title: 'Relatório de instalação', owner: 'Equipe externa', date: '25 nov 2026', permission: 'Leitura e download', state: 'Disponível' },
    ]
  }, [inboxTab])

  if (screen === 'share') {
    return (
      <main className="product-page">
        <Header eyebrow="Laudo LR-2026-0148" title="Compartilhar documento" description="Escolha contas do aplicativo e conceda somente as permissões necessárias." action={<Link href="/laudos/demo" className="product-button">Voltar ao laudo</Link>} />
        <Notice />
        <section className="product-card">
          <div className="product-section-heading">
            <div><h2>Adicionar pessoas</h2><p>Use o e-mail associado à conta da pessoa. A busca real confirmará se ela já pertence ao aplicativo.</p></div>
            <span className="product-status product-status-muted">Acesso privado</span>
          </div>
          <form className="product-recipient-form" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); adicionarDestinatario() }}>
            <div className="product-field">
              <label htmlFor="share-recipient">E-mail da conta</label>
              <input id="share-recipient" className="product-input" type="email" autoComplete="email" placeholder="pessoa@empresa.com" value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
            <button className="product-button product-button-primary" type="submit" disabled={!email.trim()}><Icon name="plus" size={16} /> Adicionar</button>
          </form>
          <div className="product-field" style={{marginTop:16}}>
            <label htmlFor="share-permission">Permissão padrão</label>
            <select id="share-permission" className="product-select" value={permission} onChange={(event) => setPermission(event.target.value)}>
              <option>Leitura</option><option>Leitura e download</option><option>Colaboração</option>
            </select>
            <small className="product-help">A colaboração permitirá alterações apenas quando o controle de versões e o histórico estiverem implementados.</small>
          </div>
          <div className="product-field" style={{marginTop:14}}>
            <label htmlFor="share-expiry">Expiração do acesso</label>
            <select id="share-expiry" className="product-select" value={expiry} onChange={(event) => setExpiry(event.target.value)}>
              <option>24 horas</option><option>7 dias</option><option>30 dias</option><option>Sem expiração</option>
            </select>
          </div>
          {recipients.length > 0 && <section className="product-recipient-list" aria-label="Destinatários selecionados">
            <div className="product-section-heading"><h3>Destinatários selecionados</h3><span>{recipients.length}</span></div>
            {recipients.map((item) => <div className="product-recipient-chip" key={item}><span className="product-avatar"><Icon name="user-round" size={16} /></span><span>{item}</span><button type="button" aria-label={'Remover ' + item} onClick={() => setRecipients((current) => current.filter((entry) => entry !== item))}><Icon name="x" size={15} /></button></div>)}
            <div className="product-share-summary"><strong>Resumo do acesso</strong><span>{permission} · {expiry}</span></div>
          </section>}
          <div className="product-disabled-note">O envio continua desativado nesta PR. Antes de habilitar, o servidor precisa validar o tenant, localizar a conta, conferir a permissão, registrar auditoria e permitir revogação.</div>
          <button type="button" className="product-button product-button-primary" disabled={recipients.length === 0}>Enviar compartilhamento (API pendente)</button>
        </section>
        <section className="product-card">
          <div className="product-section-heading"><div><h2>Exemplos de pessoas da equipe</h2><p>Contas fictícias para testar a seleção visual. Não são resultados de busca reais.</p></div></div>
          {['ana.souza@exemplo.com', 'marina.costa@exemplo.com'].map((item) => <div className="product-security-row" key={item}><div className="product-security-copy"><span className="product-avatar"><Icon name="user-round" size={16} /></span><div><strong>{item}</strong><p>Conta de demonstração</p></div></div><button type="button" className="product-button" onClick={() => adicionarDestinatario(item)} disabled={recipients.includes(item)}>Adicionar</button></div>)}
        </section>
        <section className="product-card">
          <h2>Acessos atuais · demonstração</h2>
          <div className="product-security-row"><div><strong>ana@exemplo.com</strong><p className="product-help">Leitura · convidada em 01 dez 2026</p></div><span className="product-status">Ativo</span></div>
          <div className="product-security-row"><div><strong>equipe@exemplo.com</strong><p className="product-help">Leitura e download · convidada em 29 nov 2026</p></div><span className="product-status product-status-muted">Expira em 7 dias</span></div>
        </section>
      </main>
    )
  }

  if (screen === 'inbox') {
    return (
      <main className="product-page">
        <Header eyebrow="Área de trabalho" title="Compartilhados" description="Acompanhe os laudos que outras pessoas enviaram para você e os documentos que você compartilhou." action={<Link href="/laudos" className="product-button">Todos os laudos</Link>} />
        <Notice />
        <div className="product-tabs" role="tablist" aria-label="Compartilhamentos">
          <button type="button" role="tab" aria-selected={inboxTab === 'recebidos'} className="product-tab" onClick={() => setInboxTab('recebidos')}>Compartilhados comigo</button>
          <button type="button" role="tab" aria-selected={inboxTab === 'enviados'} className="product-tab" onClick={() => setInboxTab('enviados')}>Compartilhados por mim</button>
        </div>
        <section className="product-list" aria-label="Lista de compartilhamentos">
          {reports.map((report) => <Link className="product-report-row" href="/laudos/demo" key={report.id}>
            <div className="product-report-main"><span className="product-report-icon"><Icon name="file-check" size={19} /></span><div><h2>{report.title}</h2><p>{inboxTab === 'recebidos' ? 'Compartilhado por' : 'Enviado para'} {report.owner}</p><div className="product-report-meta"><span>{report.id}</span><span>{report.date}</span><span>{report.permission}</span></div></div></div>
            <span className="product-status">{report.state}</span>
          </Link>)}
        </section>
        <section className="product-disabled-note">A lista real precisa filtrar por identidade e permissões no servidor. Nenhum laudo é exposto por busca pública ou apenas por conhecer seu identificador.</section>
      </main>
    )
  }

  if (screen === 'templates') {
    return (
      <main className="product-page">
        <Header eyebrow="Biblioteca de estrutura" title="Modelos de laudo" description="Padronize documentos com campos, seções e validações reutilizáveis." action={<Link href="/modelos/novo" className="product-button product-button-primary"><Icon name="plus" size={16} /> Criar modelo</Link>} />
        <Notice />
        <section className="product-stats"><div className="product-stat"><strong>03</strong><span>Modelos de exemplo</span></div><div className="product-stat"><strong>25</strong><span>Campos configurados</span></div><div className="product-stat"><strong>v1</strong><span>Versões publicadas</span></div></section>
        <section className="product-list">
          {SAMPLE_TEMPLATES.map((template) => <article className="product-report-row" key={template.id}>
            <div className="product-report-main"><span className="product-report-icon"><Icon name="blocks" size={19} /></span><div><h2>{template.title}</h2><p>{template.description}</p><div className="product-report-meta"><span>{template.fields} campos</span><span>Atualizado em {template.updated}</span></div></div></div>
            <Link className="product-button" href="/modelos/novo">Editar estrutura <Icon name="arrow-right" size={14} /></Link>
          </article>)}
        </section>
        <div className="product-disabled-note">A publicação de novas versões precisa preservar os laudos existentes. Salvar e publicar permanecem desativados até o versionamento e a auditoria do backend existirem.</div>
      </main>
    )
  }

  if (screen === 'templateEditor') {
    return (
      <main className="product-page">
        <Header eyebrow="Construtor de formulários" title="Novo modelo" description="Monte a estrutura do documento. Os campos abaixo são uma prévia local, não uma definição persistida." action={<Link href="/modelos" className="product-button">Voltar aos modelos</Link>} />
        <Notice />
        <section className="product-card">
          <div className="product-form-grid">
            <div className="product-field product-field-full"><label htmlFor="template-title">Nome do modelo</label><input id="template-title" className="product-input" value={modelTitle} onChange={(event) => setModelTitle(event.target.value)} /></div>
            <div className="product-field product-field-full"><label htmlFor="template-description">Descrição</label><textarea id="template-description" className="product-textarea" value={modelDescription} onChange={(event) => setModelDescription(event.target.value)} placeholder="Quando este modelo deve ser usado?" /></div>
          </div>
        </section>
        <section className="product-card">
          <div className="product-section-heading"><div><h2>Seção 1 · Identificação</h2><p>Arraste e ordene os campos quando o editor completo estiver implementado.</p></div><span className="product-status">{fields.length} campos</span></div>
          <div className="product-builder-fields">
            {fields.map((field, index) => <div className="product-builder-field" key={field.id}>
              <span className="product-builder-grip"><Icon name="grip-vertical" size={17} /></span>
              <div className="product-field"><label htmlFor={'builder-field-' + field.id}>Rótulo do campo</label><input id={'builder-field-' + field.id} className="product-input" value={field.label} onChange={(event) => setFields((current) => current.map((entry) => entry.id === field.id ? { ...entry, label: event.target.value } : entry))} /></div>
              <div className="product-field"><label htmlFor={'builder-type-' + field.id}>Tipo</label><select id={'builder-type-' + field.id} className="product-select" value={field.type} onChange={(event) => setFields((current) => current.map((entry) => entry.id === field.id ? { ...entry, type: event.target.value } : entry))}><option>Texto curto</option><option>Texto longo</option><option>Número</option><option>Data e hora</option><option>Seleção</option><option>Sim / não</option><option>Anexo</option><option>Assinatura</option></select></div>
              <label className="product-builder-required"><input type="checkbox" checked={field.required} onChange={(event) => setFields((current) => current.map((entry) => entry.id === field.id ? { ...entry, required: event.target.checked } : entry))} /> Obrigatório</label>
              <button type="button" className="product-icon-button" aria-label={'Remover campo ' + field.label} onClick={() => setFields((current) => current.filter((entry) => entry.id !== field.id))}><Icon name="trash-2" size={16} /></button>
              <span className="product-builder-index">{String(index + 1).padStart(2, '0')}</span>
            </div>)}
          </div>
          <div className="product-actions">
            <button type="button" className="product-button" onClick={() => setFields((current) => [...current, { id: Math.max(0, ...current.map((field) => field.id)) + 1, label: 'Novo campo', type: 'Texto curto', required: false }])}><Icon name="plus" size={15} /> Adicionar campo</button>
            <button type="button" className="product-button" disabled>Adicionar seção (em breve)</button>
          </div>
        </section>
        <section className="product-card">
          <h2>Prévia do formulário</h2>
          <div className="product-reader-section"><h2>{modelTitle || 'Sem título'}</h2><p>{modelDescription || 'Descrição do modelo aparecerá aqui.'}</p>{fields.map((field) => <div className="product-preview-field" key={field.id}><strong>{field.label || 'Campo sem rótulo'}{field.required ? ' *' : ''}</strong><span>{field.type}</span></div>)}</div>
          <div className="product-disabled-note">A prévia atualiza localmente. Salvar, publicar versões e alterar modelos em uso exigem validação, autorização e trilha de auditoria no servidor.</div>
          <button type="button" className="product-button product-button-primary" disabled>Salvar como rascunho (API pendente)</button>
        </section>
      </main>
    )
  }

  return (
    <main className="product-page">
      <Header eyebrow="Arquivos do documento" title="Anexos" description="Revise os arquivos selecionados para o laudo e confira os formatos aceitos." action={<Link href="/laudos/demo" className="product-button">Voltar ao laudo</Link>} />
      <Notice />
      <section className="product-card">
        <div className="product-section-heading"><div><h2>Adicionar arquivos</h2><p>PDF, JPEG, PNG e WebP. Os arquivos ficam apenas nesta sessão do navegador.</p></div><span className="product-status product-status-muted">Não enviado</span></div>
        <label className="product-upload-zone" htmlFor="report-files"><Icon name="upload" size={25} /><strong>Selecionar arquivos</strong><span>Escolha um ou mais documentos e imagens</span><input id="report-files" type="file" accept=".pdf,image/jpeg,image/png,image/webp" multiple onChange={(event) => setFiles(Array.from(event.target.files ?? []))} /></label>
        {files.length > 0 && <div className="product-list">{files.map((file) => <div className="product-attachment" key={file.name + file.lastModified}><Icon name={file.type === 'application/pdf' ? 'file-text' : 'image'} size={19} /><div><strong>{file.name}</strong><small>{file.type || 'Tipo não identificado'} · {(file.size / 1024 / 1024).toFixed(2)} MB · selecionado localmente</small></div></div>)}</div>}
        <div className="product-disabled-note">Selecionar um arquivo não o envia. O upload real exigirá validação de MIME e assinatura, limite por plano, bucket privado, antivírus e autorização por documento.</div>
        <button type="button" className="product-button product-button-primary" disabled={files.length === 0}>Enviar anexos (backend pendente)</button>
      </section>
    </main>
  )
}

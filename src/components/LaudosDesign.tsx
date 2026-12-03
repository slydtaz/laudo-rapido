'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { ReactNode } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon from '@/components/Icon'

type Screen = 'list' | 'create' | 'read' | 'share' | 'security' | 'delete'
type Filter = 'Todos' | 'Rascunhos' | 'Concluídos'

const REPORTS = [
  { id: 'LR-2026-0148', title: 'Relatório técnico de demonstração', kind: 'Visita técnica', date: '02 dez 2026', status: 'Rascunho', client: 'Cliente de exemplo' },
  { id: 'LR-2026-0147', title: 'Registro de inspeção preventiva', kind: 'Inspeção', date: '30 nov 2026', status: 'Concluído', client: 'Unidade demonstrativa' },
  { id: 'LR-2026-0146', title: 'Relato de ocorrência', kind: 'Registro factual', date: '28 nov 2026', status: 'Compartilhado', client: 'Amostra fictícia' },
] as const

const MODELS = [
  { id: 'tecnico', title: 'Relatório técnico', detail: 'Inspeção, visita, serviço realizado, evidências e conclusão.', icon: 'file-check' as const },
  { id: 'ocorrencia', title: 'Registro de ocorrência', detail: 'Linha do tempo, pessoas envolvidas, descrição objetiva e anexos.', icon: 'file-text' as const },
  { id: 'obito', title: 'Registro factual relacionado a óbito', detail: 'Organização de informações fornecidas por responsável autorizado. Não é certidão nem laudo médico/pericial.', icon: 'shield-check' as const },
]

function Notice() {
  return (
    <aside className="product-notice" role="note">
      <span className="product-notice-icon"><Icon name="info" size={17} /></span>
      <div>
        <strong>Prévia de interface, sem integração de dados</strong>
        <p>Os exemplos são fictícios. Salvar, enviar, excluir, autenticar ou exportar de verdade depende do backend e ainda não está habilitado.</p>
      </div>
    </aside>
  )
}

function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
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

export default function LaudosDesign({ screen }: { screen: Screen }) {
  const [filter, setFilter] = useState<Filter>('Todos')
  const [step, setStep] = useState(0)
  const [model, setModel] = useState('tecnico')
  const [exportOpen, setExportOpen] = useState(false)
  const [exportStep, setExportStep] = useState(0)
  const [format, setFormat] = useState('PDF')
  const [scope, setScope] = useState('Laudo completo')
  const [withAttachments, setWithAttachments] = useState(true)
  const [hideSensitive, setHideSensitive] = useState(true)
  const [email, setEmail] = useState('')
  const [permission, setPermission] = useState('Leitura')

  const visibleReports = REPORTS.filter((report) => {
    if (filter === 'Rascunhos') return report.status === 'Rascunho'
    if (filter === 'Concluídos') return report.status !== 'Rascunho'
    return true
  })

  if (screen === 'list') {
    return (
      <main className="product-page">
        <PageHeader eyebrow="Área de trabalho" title="Laudos" description="Organize documentos, acompanhe rascunhos e consulte os registros da sua equipe." action={<><Link href="/modelos" className="product-button"><Icon name="blocks" size={16} /> Modelos</Link><Link href="/compartilhados" className="product-button"><Icon name="users" size={16} /> Compartilhados</Link><Link href="/laudos/novo" className="product-button product-button-primary product-button-shine"><Icon name="plus" size={17} /> <span>Criar laudo</span></Link></>} />
        <Notice />
        <section className="product-stats" aria-label="Resumo demonstrativo">
          <div className="product-stat"><strong>03</strong><span>Laudos no exemplo</span></div>
          <div className="product-stat"><strong>01</strong><span>Rascunhos</span></div>
          <div className="product-stat"><strong>01</strong><span>Compartilhados</span></div>
        </section>
        <AbasAnimadas
          ariaLabel="Filtrar laudos"
          ativo={filter}
          aoSelecionar={(id) => setFilter(id as Filter)}
          itens={[
            { id: 'Todos', label: 'Todos' },
            { id: 'Rascunhos', label: 'Rascunhos' },
            { id: 'Concluídos', label: 'Concluídos' },
          ]}
        />
        <section className="product-list" aria-label="Laudos de demonstração">
          {visibleReports.map((report) => (
            <Link key={report.id} href="/laudos/demo" className="product-report-row">
              <div className="product-report-main">
                <span className="product-report-icon"><Icon name="file-text" size={19} /></span>
                <div>
                  <h2>{report.title}</h2>
                  <p>{report.client} · {report.kind}</p>
                  <div className="product-report-meta"><span>{report.id}</span><span>{report.date}</span></div>
                </div>
              </div>
              <span className={report.status === 'Concluído' ? 'product-status' : 'product-status product-status-muted'}>{report.status}</span>
            </Link>
          ))}
          {visibleReports.length === 0 && <div className="product-card"><p>Nenhum exemplo corresponde a este filtro.</p></div>}
        </section>
      </main>
    )
  }

  if (screen === 'create') {
    const selected = MODELS.find((item) => item.id === model) ?? MODELS[0]
    return (
      <main className="product-page">
        <PageHeader eyebrow="Novo documento" title="Criar laudo" description="Escolha um modelo e organize as informações em etapas. O formulário final será gerado a partir dos campos do modelo." action={<Link href="/laudos" className="product-button">Voltar aos laudos</Link>} />
        <Notice />
        <div className="product-stepper" aria-label="Etapas de criação">
          {['Modelo', 'Informações', 'Revisão'].map((label, index) => <div className="product-step" key={label} aria-current={step === index ? 'step' : undefined}><b>{index + 1}</b><span>{label}</span></div>)}
        </div>
        <section className="product-card">
          {step === 0 && <>
            <div><h2>Qual tipo de documento você precisa?</h2><p>Os modelos definem campos, validações e estrutura. Uma nova versão de modelo não deve alterar laudos já criados.</p></div>
            <div className="product-list">
              {MODELS.map((item) => <button type="button" key={item.id} className="product-model-card" aria-pressed={model === item.id} onClick={() => setModel(item.id)}><span className="product-card-icon"><Icon name={item.icon} size={19} /></span><span><strong>{item.title}</strong><small>{item.detail}</small></span></button>)}
            </div>
            <p className="product-help">{selected.id === 'obito' ? 'Atenção: este modelo é apenas para registro factual sob responsabilidade de pessoa autorizada. Não substitui documentos emitidos por autoridades ou profissionais habilitados.' : 'Você poderá revisar os campos antes de concluir o documento.'}</p>
          </>}
          {step === 1 && <>
            <div><h2>Informações iniciais</h2><p>Este exemplo mostra a hierarquia do formulário. Os campos reais virão do modelo publicado.</p></div>
            <div className="product-form-grid">
              <div className="product-field"><label htmlFor="demo-title">Título do laudo</label><input className="product-input" id="demo-title" defaultValue="Relatório técnico de demonstração" /></div>
              <div className="product-field"><label htmlFor="demo-date">Data e horário</label><input className="product-input" id="demo-date" type="datetime-local" defaultValue="2026-12-02T15:30" /></div>
              <div className="product-field product-field-full"><label htmlFor="demo-location">Local / unidade</label><input className="product-input" id="demo-location" placeholder="Informe o local" /></div>
              <div className="product-field product-field-full"><label htmlFor="demo-summary">Descrição objetiva</label><textarea className="product-textarea" id="demo-summary" placeholder="Registre os fatos observados, sem suposições..." /></div>
              <div className="product-field product-field-full"><label htmlFor="demo-attachments">Arquivos de apoio</label><input className="product-input" id="demo-attachments" type="file" accept=".pdf,image/png,image/jpeg,image/webp" multiple /><small className="product-help">A seleção é apenas visual. Nenhum arquivo será enviado ou armazenado nesta prévia.</small></div>
            </div>
          </>}
          {step === 2 && <>
            <div><h2>Revisar antes de salvar</h2><p>Confira o modelo e a organização das seções.</p></div>
            <div className="product-reader-section"><span className="product-status">Modelo selecionado</span><h2 style={{marginTop:10}}>{selected.title}</h2><p>{selected.detail}</p></div>
            <div className="product-disabled-note">A ação de salvar ficará indisponível até o backend implementar rascunhos, versionamento de modelo, anexos privados e auditoria.</div>
            <button type="button" className="product-button product-button-primary" disabled>Salvar laudo (aguardando backend)</button>
          </>}
          <div className="product-actions">
            <button type="button" className="product-button" disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}>Voltar etapa</button>
            {step < 2 && <button type="button" className="product-button product-button-primary product-button-pushable" onClick={() => setStep((current) => Math.min(2, current + 1))}>Continuar <Icon name="arrow-right" size={15} /></button>}
          </div>
        </section>
      </main>
    )
  }

  if (screen === 'read') {
    return (
      <main className="product-page">
        <PageHeader eyebrow="Leitor de laudo · exemplo" title="Relatório técnico de demonstração" description="LR-2026-0148 · Modelo técnico v1 · Criado em 02 dez 2026" action={<><Link href="/laudos" className="product-button">Todos os laudos</Link><Link href="/laudos/anexos" className="product-button"><Icon name="paperclip" size={16} /> Anexos</Link><Link href="/laudos/demo/compartilhar" className="product-button"><Icon name="external-link" size={16} /> Compartilhar</Link><button type="button" className="product-button product-button-primary" onClick={() => { setExportOpen(true); setExportStep(0) }}><Icon name="download" size={16} /> Exportar</button></>} />
        <Notice />
        <div className="product-reader-layout">
          <div className="product-reader-content">
            <section className="product-reader-section"><h2>Identificação</h2><p><strong>Responsável:</strong> Pessoa demonstrativa</p><p><strong>Unidade:</strong> Local de exemplo</p><p><strong>Data do registro:</strong> 02 dez 2026, 15:30</p></section>
            <section className="product-reader-section"><h2>Descrição dos fatos</h2><p>Conteúdo demonstrativo para validar tipografia, largura de leitura e hierarquia dos campos. O laudo real será renderizado de acordo com a versão do modelo usada no momento da criação.</p></section>
            <section className="product-reader-section"><h2>Conclusão / encaminhamento</h2><p>Seção de exemplo. A conclusão deve ser preenchida por um responsável autorizado e nunca inferida automaticamente a partir de anexos ou campos vazios.</p></section>
          </div>
          <aside className="product-reader-content">
            <section className="product-reader-section"><h2>Documento</h2><span className="product-status product-status-muted">Prévia não oficial</span><p style={{marginTop:10}}>Modelo técnico · versão 1</p><p>Última atualização: 02 dez 2026</p></section>
            <section className="product-reader-section"><div className="product-section-heading"><h2>Arquivos anexados</h2><Link href="/laudos/anexos" className="product-inline-link">Gerenciar</Link></div><div className="product-attachment"><Icon name="file-text" size={20} /><div><strong>evidencia-exemplo.pdf</strong><small>PDF · 248 KB · fictício</small></div></div><div className="product-attachment" style={{marginTop:8}}><Icon name="image" size={20} /><div><strong>foto-exemplo.jpg</strong><small>Imagem · 1,2 MB · fictícia</small></div></div></section>
            <section className="product-reader-section"><h2>Histórico</h2><p>Rascunho criado</p><p>Revisão pendente</p><p className="product-help">A linha do tempo real depende do log de auditoria do servidor.</p></section>
          </aside>
        </div>
        {exportOpen && <div className="product-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setExportOpen(false) }}>
          <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="export-title">
            <header className="product-modal-header"><div><h2 id="export-title">Preparar arquivo</h2><p>Escolha como deseja organizar a cópia no dispositivo.</p></div><button type="button" className="product-button" onClick={() => setExportOpen(false)} aria-label="Fechar">Fechar</button></header>
            <div className="product-stepper" style={{marginTop:18}}>{['Formato','Conteúdo','Revisão'].map((label,index)=><div key={label} className="product-step" aria-current={exportStep===index?'step':undefined}><b>{index+1}</b><span>{label}</span></div>)}</div>
            {exportStep===0 && <div className="product-modal-options">{['PDF','ZIP com anexos'].map(value=><button key={value} className="product-option" type="button" aria-pressed={format===value} onClick={()=>setFormat(value)}><Icon name={value==='PDF'?'file-text':'blocks'} size={19}/><span>{value}</span></button>)}</div>}
            {exportStep===1 && <div className="product-modal-options"><label className="product-field"><span>O que incluir</span><select className="product-select" value={scope} onChange={event=>setScope(event.target.value)}><option>Laudo completo</option><option>Somente seções selecionadas</option><option>Resumo para impressão</option></select></label><label className="product-toggle-row"><input type="checkbox" checked={withAttachments} onChange={event=>setWithAttachments(event.target.checked)}/><span><strong>Incluir anexos</strong><small>Imagens e PDFs compatíveis, quando o serviço de exportação estiver pronto.</small></span></label><label className="product-toggle-row"><input type="checkbox" checked={hideSensitive} onChange={event=>setHideSensitive(event.target.checked)}/><span><strong>Ocultar campos sensíveis</strong><small>Respeitar a classificação e as permissões definidas para cada campo.</small></span></label></div>}
            {exportStep===2 && <div className="product-disabled-note"><strong>Resumo:</strong> {format} · {scope} · {withAttachments?'com anexos':'sem anexos'} · {hideSensitive?'ocultando campos sensíveis':'incluindo campos sensíveis'}. A geração real ainda depende da integração de exportação.</div>}
            <div className="product-actions" style={{marginTop:18}}><button type="button" className="product-button" onClick={()=>exportStep===0?setExportOpen(false):setExportStep(value=>value-1)}>Voltar</button>{exportStep<2?<button type="button" className="product-button product-button-primary" onClick={()=>setExportStep(value=>value+1)}>Continuar</button>:<button type="button" className="product-button product-button-primary" disabled>Gerar arquivo (backend pendente)</button>}</div>
          </section>
        </div>}
      </main>
    )
  }

  if (screen === 'share') {
    return (
      <main className="product-page">
        <PageHeader eyebrow="Permissões do documento" title="Compartilhar laudo" description="Convide alguém da equipe e escolha exatamente o que essa pessoa poderá fazer." action={<Link href="/laudos/demo" className="product-button">Voltar ao laudo</Link>} />
        <Notice />
        <section className="product-card">
          <h2>Convidar por e-mail</h2>
          <div className="product-form-grid">
            <div className="product-field product-field-full"><label htmlFor="share-email">E-mail da pessoa</label><input id="share-email" className="product-input" type="email" placeholder="nome@empresa.com" value={email} onChange={event=>setEmail(event.target.value)}/></div>
            <div className="product-field"><label htmlFor="share-permission">Permissão</label><select id="share-permission" className="product-select" value={permission} onChange={event=>setPermission(event.target.value)}><option>Leitura</option><option>Leitura e download</option><option>Colaboração</option></select></div>
            <div className="product-field"><label htmlFor="share-expiry">Validade sugerida</label><select id="share-expiry" className="product-select" defaultValue="7 dias"><option>24 horas</option><option>7 dias</option><option>30 dias</option></select></div>
          </div>
          <div className="product-disabled-note">Convites reais precisam de validação de identidade, vínculo de tenant, expiração, revogação e registro de auditoria.</div>
          <button type="button" className="product-button product-button-primary" disabled>Enviar convite (backend pendente)</button>
        </section>
        <section className="product-card">
          <h2>Acessos existentes · exemplo</h2>
          <div className="product-security-row"><div><strong>ana@exemplo.com</strong><p className="product-help">Leitura · convidada em 01 dez 2026</p></div><span className="product-status">Ativo</span></div>
          <div className="product-security-row"><div><strong>equipe@exemplo.com</strong><p className="product-help">Leitura e download · convidada em 29 nov 2026</p></div><span className="product-status product-status-muted">Expira em 7 dias</span></div>
        </section>
      </main>
    )
  }

  if (screen === 'security') {
    return (
      <main className="product-page">
        <PageHeader eyebrow="Minha conta" title="Segurança da conta" description="Acesse cada camada de proteção, confira sessões e organize a recuperação de acesso." action={<Link href="/conta" className="product-button">Voltar à conta</Link>} />
        <Notice />
        <section className="product-card">
          <div className="product-security-row">
            <div className="product-security-copy"><span className="product-card-icon"><Icon name="shield-check" size={19}/></span><div><h2>Aplicativo autenticador</h2><p>Configuração TOTP, QR Code temporário, confirmação e recuperação.</p></div></div>
            <Link href="/conta/seguranca/autenticador" className="product-button">Configurar <Icon name="arrow-right" size={14}/></Link>
          </div>
          <div className="product-security-row">
            <div className="product-security-copy"><span className="product-card-icon"><Icon name="lock-keyhole" size={19}/></span><div><h2>Código por e-mail</h2><p>Segundo fator com validade curta, verificação e limite de tentativas.</p></div></div>
            <Link href="/conta/seguranca/email" className="product-button">Ver método <Icon name="arrow-right" size={14}/></Link>
          </div>
          <div className="product-security-row">
            <div className="product-security-copy"><span className="product-card-icon"><Icon name="clock-3" size={19}/></span><div><h2>Dispositivos e sessões</h2><p>Visualização de acessos ativos e revogação de sessões no servidor.</p></div></div>
            <Link href="/conta/seguranca/dispositivos" className="product-button">Ver sessões <Icon name="arrow-right" size={14}/></Link>
          </div>
          <div className="product-security-row">
            <div className="product-security-copy"><span className="product-card-icon"><Icon name="lock-keyhole" size={19}/></span><div><h2>Códigos de recuperação</h2><p>Alternativa de uso único para recuperar o acesso quando perder o autenticador.</p></div></div>
            <Link href="/conta/seguranca/recuperacao" className="product-button">Ver recuperação <Icon name="arrow-right" size={14}/></Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="product-page">
      <PageHeader eyebrow="Minha conta · privacidade" title="Excluir conta" description="Revise as consequências e responsabilidades antes de iniciar um pedido definitivo." action={<Link href="/conta" className="product-button">Voltar à conta</Link>} />
      <Notice />
      <section className="product-danger-card">
        <h2>Esta ação pode ser irreversível</h2>
        <p>Antes do encerramento, o servidor deve confirmar sua identidade, verificar workspaces, permitir exportação e aplicar retenções obrigatórias. Dados de outros membros não podem ser apagados por engano.</p>
      </section>
      <section className="product-card">
        <div className="product-stepper" aria-label="Etapas de exclusão">
          <div className="product-step" aria-current="step"><b>1</b><span>Revisão</span></div>
          <div className="product-step"><b>2</b><span>Identidade</span></div>
          <div className="product-step"><b>3</b><span>Solicitação</span></div>
        </div>
        <h2>O processo começa por uma revisão</h2>
        <p>Confira seus documentos, anexos, membros de workspace e informações que podem exigir retenção antes de avançar.</p>
        <div className="product-disabled-note">Esta prévia não consulta seus dados e não cria pedido de exclusão.</div>
        <Link href="/conta/excluir/revisao" className="product-button product-button-primary product-button-shine"><Icon name="file-text" size={16}/> <span>Revisar dados e continuar</span></Link>
      </section>
    </main>
  )
}

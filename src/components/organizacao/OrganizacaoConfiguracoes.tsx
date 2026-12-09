'use client'

import Link from 'next/link'

import Icon from '@/components/Icon'
import { PAPEL_ROTULO, useOrganizacao } from './OrganizacaoShell'

export default function OrganizacaoConfiguracoes() {
  const { nome, papel, email, usuarioNome } = useOrganizacao()
  const podeGerir = papel === 'proprietario' || papel === 'admin'

  return (
    <>
      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Identidade da organização</h2>
            <p>
              Dados usados no seletor de organização e nos convites. A edição com auditoria entra
              junto com o backend de organizações.
            </p>
          </div>
          <span className="product-status product-status-muted">Somente leitura</span>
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

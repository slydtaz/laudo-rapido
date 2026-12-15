'use client'

import { useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon, { type IconName } from '@/components/Icon'
import { PAPEL_ROTULO, useOrganizacao, type PapelOrganizacao } from './OrganizacaoShell'

type DetalhePapel = {
  id: PapelOrganizacao
  icone: IconName
  resumo: string
  pode: string[]
}

const PAPEIS: DetalhePapel[] = [
  {
    id: 'proprietario',
    icone: 'crown',
    resumo: 'Controla a organização, as pessoas e a configuração geral.',
    pode: [
      'Gerencia pessoas e altera papel, prioridade e status.',
      'Promove outras pessoas a proprietário; o último proprietário ativo não pode ser removido nem suspenso.',
      'Enxerga a organização e todos os laudos do próprio tenant.',
      'Pode sair da organização quando existe outro proprietário ativo e excluir a organização quando não há outros membros ativos.',
    ],
  },
  {
    id: 'admin',
    icone: 'shield-check',
    resumo: 'Ajuda a manter a equipe e o espaço organizados, sem assumir a propriedade.',
    pode: [
      'Gerencia pessoas e altera papel, prioridade e status.',
      'Não pode promover nem rebaixar um proprietário.',
      'Enxerga a organização e todos os laudos do próprio tenant.',
      'Acessa as abas de convites, propostas, atividade e ajustes da organização.',
    ],
  },
  {
    id: 'colaborador',
    icone: 'pencil',
    resumo: 'Trabalha nos laudos e mantém o conteúdo do dia a dia.',
    pode: [
      'Cria laudos e edita rascunhos ou laudos sincronizados dos quais é autor.',
      'Acessa laudos de equipe entregues e laudos com concessão explícita de leitura ou edição.',
      'Não edita laudo entregue: o servidor bloqueia a alteração.',
      'Não gerencia pessoas nem muda papéis.',
    ],
  },
  {
    id: 'leitor',
    icone: 'eye',
    resumo: 'Consulta o que foi entregue pela equipe ou compartilhado, sem alterar o conteúdo.',
    pode: [
      'Enxerga laudos de equipe entregues e laudos com concessão explícita de leitura.',
      'Não cria laudos, não edita e não gerencia pessoas.',
      'Pode comentar em laudos aos quais tem acesso.',
      'Recebe acesso individual pelo fluxo de Compartilhar do laudo.',
    ],
  },
]

const CAPACIDADES: Array<{ capacidade: string; papeis: PapelOrganizacao[] }> = [
  { capacidade: 'Ver a organização', papeis: ['proprietario', 'admin', 'colaborador', 'leitor'] },
  { capacidade: 'Criar laudo', papeis: ['proprietario', 'admin', 'colaborador'] },
  { capacidade: 'Editar laudo próprio', papeis: ['proprietario', 'admin', 'colaborador'] },
  { capacidade: 'Editar laudo entregue', papeis: [] },
  { capacidade: 'Conceder acesso a um laudo', papeis: ['proprietario', 'admin', 'colaborador'] },
  { capacidade: 'Gerenciar pessoas', papeis: ['proprietario', 'admin'] },
  { capacidade: 'Promover a proprietário', papeis: ['proprietario'] },
  { capacidade: 'Convidar pessoas', papeis: ['proprietario', 'admin'] },
  { capacidade: 'Excluir a organização', papeis: ['proprietario'] },
]

const ROTULO_CURTO: Record<PapelOrganizacao, string> = {
  proprietario: 'Prop.',
  admin: 'Admin',
  colaborador: 'Colab.',
  leitor: 'Leitor',
}

function temPapel(papeis: string[], papel: PapelOrganizacao) {
  return papeis.includes(papel)
}

export default function OrganizacaoPapeis() {
  const { papel } = useOrganizacao()
  const [ativo, setAtivo] = useState<PapelOrganizacao>('proprietario')
  const detalhe = PAPEIS.find((item) => item.id === ativo) ?? PAPEIS[0]

  return (
    <>
      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Papéis e permissões</h2>
            <p>
              Papel é o que a pessoa pode fazer. Prioridade é a ordem da fila de trabalho. Os dois
              ficam na área de Pessoas, em colunas separadas.
            </p>
          </div>
          <span className="product-status product-status-muted">Seu papel: {PAPEL_ROTULO[papel]}</span>
        </div>

        <AbasAnimadas
          className="org-papel-abas"
          ariaLabel="Papéis da organização"
          ativo={ativo}
          aoSelecionar={(id) => setAtivo(id as PapelOrganizacao)}
          itens={PAPEIS.map((item) => ({ id: item.id, label: PAPEL_ROTULO[item.id], icon: item.icone }))}
        />

        <div className="org-papel-detalhe">
          <header>
            <span className="org-papel-icone"><Icon name={detalhe.icone} size={21} /></span>
            <div>
              <h3>{PAPEL_ROTULO[detalhe.id]}</h3>
              <p>{detalhe.resumo}</p>
            </div>
          </header>

          <div className="org-papel-colunas">
            <div>
              <p className="product-eyebrow">Aplicado no servidor</p>
              <ul className="org-lista-check">
                {detalhe.pode.map((item) => (
                  <li key={item}><Icon name="check-circle" size={15} /> {item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Matriz rápida</h2>
            <p>O que cada papel pode fazer no servidor hoje.</p>
          </div>
        </div>

        <div className="org-matriz" role="table" aria-label="Permissões por papel">
          <div className="org-matriz-linha org-matriz-cabecalho" role="row">
            <span role="columnheader">Capacidade</span>
            {PAPEIS.map((item) => (
              <span role="columnheader" key={item.id}>
                <span className="org-matriz-rotulo-longo">{PAPEL_ROTULO[item.id]}</span>
                <span className="org-matriz-rotulo-curto" aria-hidden="true">{ROTULO_CURTO[item.id]}</span>
              </span>
            ))}
          </div>
          {CAPACIDADES.map((linha) => (
            <div className="org-matriz-linha" role="row" key={linha.capacidade}>
              <span role="cell">{linha.capacidade}</span>
              {PAPEIS.map((item) => (
                <span role="cell" key={item.id} aria-label={temPapel(linha.papeis, item.id) ? 'Permitido' : 'Não permitido'}>
                  {temPapel(linha.papeis, item.id) ? (
                    <span className="org-matriz-sim"><Icon name="check" size={14} /></span>
                  ) : (
                    <span className="org-matriz-nao">-</span>
                  )}
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="shield-check" size={17} /></span>
        <div>
          <strong>Permissões verificadas no servidor</strong>
          <p>
            O isolamento é por organização e cada rota valida papel, vínculo ativo e concessões do
            laudo. Laudos entregues ficam somente leitura e concessões individuais são feitas em
            Compartilhar.
          </p>
        </div>
      </aside>
    </>
  )
}

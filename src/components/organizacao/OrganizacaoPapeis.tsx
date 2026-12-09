'use client'

import { useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon, { type IconName } from '@/components/Icon'
import { PAPEL_ROTULO, useOrganizacao, type PapelOrganizacao } from './OrganizacaoShell'

type DetalhePapel = {
  id: PapelOrganizacao
  icone: IconName
  resumo: string
  hoje: string[]
  planejado: string[]
}

const PAPEIS: DetalhePapel[] = [
  {
    id: 'proprietario',
    icone: 'crown',
    resumo: 'Controla a organização, as pessoas e a configuração geral.',
    hoje: [
      'Gerencia pessoas e altera papel, prioridade e status.',
      'Não consegue remover ou suspender o último proprietário ativo.',
      'Enxerga a organização e os laudos do próprio tenant.',
    ],
    planejado: [
      'Transferir propriedade com confirmação do destinatário e auditoria.',
      'Excluir a organização com período de carência.',
    ],
  },
  {
    id: 'admin',
    icone: 'shield-check',
    resumo: 'Ajuda a manter a equipe e o espaço organizados, sem assumir a propriedade.',
    hoje: [
      'Gerencia pessoas e altera papel, prioridade e status.',
      'Não pode promover alguém a proprietário.',
      'Enxerga a organização e os laudos do próprio tenant.',
    ],
    planejado: [
      'Convidar pessoas por e-mail, link ou código.',
      'Editar políticas da organização dentro de limites definidos.',
    ],
  },
  {
    id: 'colaborador',
    icone: 'pencil',
    resumo: 'Trabalha nos laudos e mantém o conteúdo do dia a dia.',
    hoje: [
      'Cria laudos e edita rascunhos ou laudos sincronizados.',
      'Não edita laudo entregue: o servidor bloqueia a alteração.',
      'Não gerencia pessoas nem muda papéis.',
    ],
    planejado: [
      'Editar apenas laudos de que é autor ou recebeu concessão explícita.',
      'Comentar e responder em laudos compartilhados.',
    ],
  },
  {
    id: 'leitor',
    icone: 'eye',
    resumo: 'Consulta o que foi compartilhado, sem alterar o conteúdo.',
    hoje: [
      'Enxerga a organização e os laudos do próprio tenant.',
      'Não cria, não edita e não gerencia pessoas.',
      'A restrição por laudo individual ainda não está aplicada.',
    ],
    planejado: [
      'Abrir somente laudos entregues e concedidos ao seu papel.',
      'Baixar PDF e acompanhar comentários sem editar.',
    ],
  },
]

const CAPACIDADES = [
  { capacidade: 'Ver a organização', papeis: ['proprietario', 'admin', 'colaborador', 'leitor'] },
  { capacidade: 'Criar e editar laudo', papeis: ['proprietario', 'admin', 'colaborador'] },
  { capacidade: 'Editar laudo entregue', papeis: [] },
  { capacidade: 'Gerenciar pessoas', papeis: ['proprietario', 'admin'] },
  { capacidade: 'Promover a proprietário', papeis: ['proprietario'] },
  { capacidade: 'Convidar pessoas', papeis: ['proprietario', 'admin'] },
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
              <p className="product-eyebrow">Aplicado hoje no servidor</p>
              <ul className="org-lista-check">
                {detalhe.hoje.map((item) => (
                  <li key={item}><Icon name="check-circle" size={15} /> {item}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="product-eyebrow">Planejado para a próxima fatia</p>
              <ul className="org-lista-check org-lista-planejado">
                {detalhe.planejado.map((item) => (
                  <li key={item}><Icon name="clock-3" size={15} /> {item}</li>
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
            <p>O que cada papel pode fazer hoje. Itens sem marca ainda não estão aplicados.</p>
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
                    <span className="org-matriz-nao">—</span>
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
          <strong>Permissão por recurso é a próxima etapa</strong>
          <p>
            Hoje o isolamento é por organização e a edição de laudo entregue é bloqueada. Ainda falta
            autor por laudo, concessão explícita e checagem de status em todas as rotas. O desenho
            acima separa o que já existe do que está planejado para não prometer controle inexistente.
          </p>
        </div>
      </aside>
    </>
  )
}

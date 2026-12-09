'use client'

import { useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon from '@/components/Icon'
import { PAPEL_ROTULO, useOrganizacao, type PapelOrganizacao } from './OrganizacaoShell'

type Canal = 'email' | 'link' | 'codigo'

const CANAIS = [
  { id: 'email', label: 'Por e-mail', icon: 'user-plus' as const },
  { id: 'link', label: 'Link', icon: 'external-link' as const },
  { id: 'codigo', label: 'Código', icon: 'lock-keyhole' as const },
]

const PAPEIS_CONVITE: PapelOrganizacao[] = ['colaborador', 'leitor', 'admin']

const PASSOS = [
  {
    titulo: 'Escolha o canal',
    texto: 'E-mail para uma pessoa específica, link para um grupo ou código curto para ler em voz alta.',
  },
  {
    titulo: 'Defina o papel inicial',
    texto: 'O convite nasce com o menor acesso necessário. O papel pode ser ajustado depois em Pessoas.',
  },
  {
    titulo: 'Acompanhe a entrada',
    texto: 'Convites pendentes, expirados e aceitos ficam na mesma lista, com prazo e autor visíveis.',
  },
]

export default function OrganizacaoConvites() {
  const { papel } = useOrganizacao()
  const [canal, setCanal] = useState<Canal>('email')
  const [email, setEmail] = useState('')
  const [papelConvite, setPapelConvite] = useState<PapelOrganizacao>('colaborador')
  const [mensagem, setMensagem] = useState('')
  const podeGerir = papel === 'proprietario' || papel === 'admin'

  return (
    <>
      <section className="product-card org-convite-cabecalho">
        <div className="product-section-heading">
          <div>
            <h2>Convidar para a organização</h2>
            <p>
              O convite cria um vínculo pendente. Nada é enviado até você confirmar e o backend
              registrar o convite com prazo e autor.
            </p>
          </div>
          <span className="product-status product-status-muted">Nenhum convite enviado</span>
        </div>

        <AbasAnimadas
          ariaLabel="Canal do convite"
          ativo={canal}
          aoSelecionar={(id) => setCanal(id as Canal)}
          itens={CANAIS}
        />

        <div className="org-convite-grade">
          <div className="org-convite-form">
            {canal === 'email' && (
              <>
                <label className="org-campo">
                  <span>E-mail da pessoa</span>
                  <input
                    type="email"
                    value={email}
                    placeholder="nome@empresa.com"
                    autoComplete="email"
                    onChange={(evento) => setEmail(evento.target.value)}
                  />
                  <small>O convite é vinculado a este e-mail. A pessoa entra com a própria conta.</small>
                </label>

                <label className="org-campo">
                  <span>Papel inicial</span>
                  <select
                    value={papelConvite}
                    onChange={(evento) => setPapelConvite(evento.target.value as PapelOrganizacao)}
                  >
                    {PAPEIS_CONVITE.map((item) => (
                      <option key={item} value={item}>{PAPEL_ROTULO[item]}</option>
                    ))}
                  </select>
                  <small>Administrador só deve ser usado quando a pessoa realmente for gerir a equipe.</small>
                </label>

                <label className="org-campo">
                  <span>Mensagem (opcional)</span>
                  <textarea
                    value={mensagem}
                    maxLength={280}
                    rows={3}
                    placeholder="Ex.: Este é o espaço da equipe de campo."
                    onChange={(evento) => setMensagem(evento.target.value)}
                  />
                  <small>{mensagem.length}/280 caracteres.</small>
                </label>
              </>
            )}

            {canal === 'link' && (
              <div className="org-canal-explicacao">
                <span className="org-canal-icone"><Icon name="external-link" size={20} /></span>
                <div>
                  <strong>Link de convite com prazo</strong>
                  <p>
                    O link será de uso controlado, com expiração e limite de entradas. Quem abrir
                    entra na organização com o papel escolhido, depois de autenticar.
                  </p>
                </div>
              </div>
            )}

            {canal === 'codigo' && (
              <div className="org-canal-explicacao">
                <span className="org-canal-icone"><Icon name="lock-keyhole" size={20} /></span>
                <div>
                  <strong>Código curto para leitura</strong>
                  <p>
                    Um código de 6 caracteres, válido por tempo limitado, para quando o e-mail não
                    é o melhor caminho. O código nunca concede acesso sozinho: exige login.
                  </p>
                </div>
              </div>
            )}

            <div className="org-convite-acoes">
              <button
                type="button"
                className="product-button product-button-primary"
                disabled
                title={
                  podeGerir
                    ? 'O envio será habilitado quando a API de convites estiver conectada.'
                    : 'Somente proprietário ou administrador pode convidar.'
                }
              >
                <Icon name="user-plus" size={16} />
                {canal === 'email' ? 'Enviar convite' : canal === 'link' ? 'Gerar link' : 'Gerar código'}
              </button>
              <span className="product-help">
                {podeGerir
                  ? 'Botão desabilitado de propósito: a API de convites ainda não existe. Nada seria enviado.'
                  : 'Seu papel atual não permite convidar pessoas.'}
              </span>
            </div>
          </div>

          <aside className="org-convite-lateral">
            <p className="product-eyebrow">Como vai funcionar</p>
            <ol className="org-passos">
              {PASSOS.map((passo, indice) => (
                <li key={passo.titulo}>
                  <span className="org-passo-numero">{indice + 1}</span>
                  <span>
                    <strong>{passo.titulo}</strong>
                    <small>{passo.texto}</small>
                  </span>
                </li>
              ))}
            </ol>
            <div className="product-disabled-note">
              Enquanto a API não chega, esta tela serve para validar o desenho. Nenhum e-mail, link
              ou código é gerado.
            </div>
          </aside>
        </div>
      </section>

      <section className="product-card">
        <div className="product-section-heading">
          <div>
            <h2>Convites pendentes</h2>
            <p>Quem ainda não entrou, com prazo e papel definidos no envio.</p>
          </div>
          <span className="product-status product-status-muted">0 pendentes</span>
        </div>
        <div className="org-vazio">
          <span className="org-vazio-icone"><Icon name="user-plus" size={22} /></span>
          <strong>Nenhum convite pendente</strong>
          <p>
            A lista virá da API de convites. Convites expirados e aceitos também aparecerão aqui,
            com a data e o autor de cada ação.
          </p>
        </div>
      </section>

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="shield-check" size={17} /></span>
        <div>
          <strong>Convite não é permissão</strong>
          <p>
            Aceitar o convite cria o vínculo com a organização. O acesso a cada laudo continua
            dependendo de autoria, pasta e concessões explícitas.
          </p>
        </div>
      </aside>
    </>
  )
}

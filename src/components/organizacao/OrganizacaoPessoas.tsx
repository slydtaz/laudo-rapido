'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import AbasAnimadas from '@/components/AbasAnimadas'
import Icon from '@/components/Icon'
import { useToast } from '@/components/ToastProvider'
import { PAPEL_ROTULO, useOrganizacao, type PapelOrganizacao } from './OrganizacaoShell'

type Prioridade = 'alta' | 'media' | 'baixa'
type StatusMembro = 'ativo' | 'suspenso' | 'convidado'

type Membro = {
  id: string
  nome: string
  email: string
  papel: PapelOrganizacao
  prioridade: Prioridade
  statusMembro: StatusMembro
  criadoEm: string | null
}

type Filtro = 'todos' | 'ativos' | 'suspensos' | 'convidados'
type DialogoTipo = 'perfil' | 'papel' | 'prioridade' | 'status'

const PRIORIDADES: Array<{ valor: Prioridade; rotulo: string; descricao: string }> = [
  { valor: 'alta', rotulo: 'Alta', descricao: 'Primeiro na fila de trabalho e nas notificações.' },
  { valor: 'media', rotulo: 'Média', descricao: 'Prioridade padrão para a maior parte da equipe.' },
  { valor: 'baixa', rotulo: 'Baixa', descricao: 'Recebe tarefas quando a fila principal estiver livre.' },
]

const PAPEIS: Array<{ valor: PapelOrganizacao; rotulo: string; descricao: string }> = [
  { valor: 'proprietario', rotulo: 'Proprietário', descricao: 'Controla a organização, pessoas e transferência de propriedade.' },
  { valor: 'admin', rotulo: 'Administrador', descricao: 'Gerencia pessoas e configurações permitidas, sem promover proprietário.' },
  { valor: 'colaborador', rotulo: 'Colaborador', descricao: 'Cria e edita documentos dentro das próprias atribuições e grants.' },
  { valor: 'leitor', rotulo: 'Leitor', descricao: 'Consulta somente os documentos e campos aos quais recebeu acesso.' },
]

const STATUS_ROTULO: Record<StatusMembro, string> = {
  ativo: 'Ativo',
  suspenso: 'Suspenso',
  convidado: 'Convidado',
}

function iniciais(nome: string): string {
  return (
    nome
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0]?.toLocaleUpperCase('pt-BR') ?? '')
      .join('') || 'LR'
  )
}

function formatarData(valor: string | null): string {
  if (!valor) return 'Data não informada'
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return 'Data não informada'
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function MenuMembro({
  membro,
  podeGerir,
  onAbrir,
}: {
  membro: Membro
  podeGerir: boolean
  onAbrir: (tipo: DialogoTipo) => void
}) {
  const [aberto, setAberto] = useState(false)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const menuId = `menu-membro-${membro.id}`

  useEffect(() => {
    if (!aberto) return
    function aoClicarFora(evento: PointerEvent) {
      const alvo = evento.target
      if (alvo instanceof Element && !alvo.closest(`[data-menu-membro="${membro.id}"]`)) setAberto(false)
    }
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return
      setAberto(false)
      botaoRef.current?.focus()
    }
    document.addEventListener('pointerdown', aoClicarFora)
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('pointerdown', aoClicarFora)
      document.removeEventListener('keydown', aoTeclar)
    }
  }, [aberto, membro.id])

  function escolher(tipo: DialogoTipo) {
    setAberto(false)
    onAbrir(tipo)
  }

  return (
    <div className="org-menu-membro" data-menu-membro={membro.id}>
      <button
        ref={botaoRef}
        type="button"
        className="product-icon-button"
        aria-label={`Ações de ${membro.nome}`}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={menuId}
        onClick={() => setAberto((valor) => !valor)}
      >
        <Icon name="more-horizontal" size={17} />
      </button>
      {aberto && (
        <div id={menuId} className="org-menu-painel" role="menu" aria-label={`Ações de ${membro.nome}`}>
          <button type="button" role="menuitem" onClick={() => escolher('perfil')}>
            <Icon name="user-round" size={15} /> Ver detalhes
          </button>
          {podeGerir && (
            <>
              <button type="button" role="menuitem" onClick={() => escolher('papel')}>
                <Icon name="shield-check" size={15} /> Alterar papel
              </button>
              <button type="button" role="menuitem" onClick={() => escolher('prioridade')}>
                <Icon name="layers-3" size={15} /> Alterar prioridade
              </button>
              <button type="button" role="menuitem" onClick={() => escolher('status')}>
                <Icon name={membro.statusMembro === 'ativo' ? 'lock-keyhole' : 'check-circle'} size={15} />
                {membro.statusMembro === 'ativo' ? 'Suspender acesso' : 'Reativar acesso'}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function DialogoMembro({
  membro,
  tipo,
  podeGerir,
  podePromoverProprietario,
  salvando,
  onFechar,
  onAtualizar,
}: {
  membro: Membro
  tipo: DialogoTipo
  podeGerir: boolean
  podePromoverProprietario: boolean
  salvando: boolean
  onFechar: () => void
  onAtualizar: (id: string, dados: Partial<Pick<Membro, 'papel' | 'prioridade' | 'statusMembro'>>) => Promise<void>
}) {
  const [papel, setPapel] = useState<PapelOrganizacao>(membro.papel)
  const [prioridade, setPrioridade] = useState<Prioridade>(membro.prioridade)
  const tituloId = `membro-dialogo-${membro.id}`
  const fecharRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    fecharRef.current?.focus()
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') onFechar()
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [onFechar])

  const titulo =
    tipo === 'perfil' ? 'Detalhes da pessoa'
      : tipo === 'papel' ? 'Alterar papel'
        : tipo === 'prioridade' ? 'Alterar prioridade'
          : membro.statusMembro === 'ativo' ? 'Suspender acesso' : 'Reativar acesso'

  return (
    <div
      className="product-modal-backdrop"
      role="presentation"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) onFechar()
      }}
    >
      <section className="product-modal org-modal" role="dialog" aria-modal="true" aria-labelledby={tituloId}>
        <header className="product-modal-header">
          <div>
            <h2 id={tituloId}>{titulo}</h2>
            <p>{membro.nome} · {membro.email}</p>
          </div>
          <button ref={fecharRef} type="button" className="product-button" onClick={onFechar} aria-label="Fechar">
            Fechar
          </button>
        </header>

        {tipo === 'perfil' && (
          <div className="org-perfil">
            <div className="org-perfil-identidade">
              <span className="org-avatar org-avatar-pequeno" aria-hidden="true">{iniciais(membro.nome)}</span>
              <div>
                <strong>{membro.nome}</strong>
                <small>{membro.email}</small>
              </div>
            </div>
            <dl className="org-perfil-dados">
              <div><dt>Papel</dt><dd>{PAPEL_ROTULO[membro.papel]}</dd></div>
              <div><dt>Prioridade</dt><dd>{PRIORIDADES.find((item) => item.valor === membro.prioridade)?.rotulo ?? 'Média'}</dd></div>
              <div><dt>Status</dt><dd>{STATUS_ROTULO[membro.statusMembro]}</dd></div>
              <div><dt>Na organização desde</dt><dd>{formatarData(membro.criadoEm)}</dd></div>
            </dl>
            <p className="product-disabled-note">
              Foto e edição de perfil ficam em Conta. O e-mail não é usado como identificador
              público.
            </p>
          </div>
        )}

        {tipo === 'papel' && (
          <div className="product-modal-options">
            {PAPEIS.map((item) => (
              <button
                key={item.valor}
                type="button"
                className="product-option"
                aria-pressed={papel === item.valor}
                disabled={
                  !podeGerir ||
                  salvando ||
                  (item.valor === 'proprietario' &&
                    membro.papel !== 'proprietario' &&
                    !podePromoverProprietario)
                }
                title={
                  item.valor === 'proprietario' &&
                  membro.papel !== 'proprietario' &&
                  !podePromoverProprietario
                    ? 'Somente um proprietário pode promover outra pessoa a proprietário.'
                    : undefined
                }
                onClick={() => setPapel(item.valor)}
              >
                <Icon name={item.valor === 'proprietario' ? 'crown' : item.valor === 'admin' ? 'shield-check' : item.valor === 'colaborador' ? 'pencil' : 'eye'} size={18} />
                <span><strong>{item.rotulo}</strong><small>{item.descricao}</small></span>
              </button>
            ))}
            {membro.papel !== 'proprietario' && (
              <p className="product-help">
                {podePromoverProprietario
                  ? 'Ao promover a proprietário, a pessoa passa a gerenciar a organização e outros proprietários. A mudança fica registrada na auditoria.'
                  : 'Somente um proprietário pode promover outra pessoa a proprietário.'}
              </p>
            )}
          </div>
        )}

        {tipo === 'prioridade' && (
          <div className="product-modal-options">
            {PRIORIDADES.map((item) => (
              <button
                key={item.valor}
                type="button"
                className="product-option"
                aria-pressed={prioridade === item.valor}
                disabled={!podeGerir || salvando}
                onClick={() => setPrioridade(item.valor)}
              >
                <Icon name="layers-3" size={18} />
                <span><strong>{item.rotulo}</strong><small>{item.descricao}</small></span>
              </button>
            ))}
          </div>
        )}

        {tipo === 'status' && (
          <div className="org-status-confirmacao">
            <span className={membro.statusMembro === 'ativo' ? 'org-status-icone is-warning' : 'org-status-icone'}>
              <Icon name={membro.statusMembro === 'ativo' ? 'lock-keyhole' : 'check-circle'} size={22} />
            </span>
            <div>
              <strong>
                {membro.statusMembro === 'ativo'
                  ? `${membro.nome} perde o acesso à organização até ser reativado.`
                  : `${membro.nome} volta a acessar a organização com o papel atual.`}
              </strong>
              <p>
                {membro.statusMembro === 'ativo'
                  ? 'Suspender não exclui a conta nem apaga documentos. As sessões ativas dessa pessoa nesta organização são encerradas agora.'
                  : 'A reativação vale apenas para esta organização; a pessoa poderá entrar novamente com o papel atual.'}
              </p>
            </div>
          </div>
        )}

        <div className="product-actions org-modal-acoes">
          <button type="button" className="product-button" onClick={onFechar} disabled={salvando}>
            Cancelar
          </button>
          {tipo === 'papel' && (
            <button
              type="button"
              className="product-button product-button-primary"
              disabled={!podeGerir || salvando || papel === membro.papel}
              onClick={() => void onAtualizar(membro.id, { papel })}
            >
              {salvando ? 'Salvando…' : 'Salvar papel'}
            </button>
          )}
          {tipo === 'prioridade' && (
            <button
              type="button"
              className="product-button product-button-primary"
              disabled={!podeGerir || salvando || prioridade === membro.prioridade}
              onClick={() => void onAtualizar(membro.id, { prioridade })}
            >
              {salvando ? 'Salvando…' : 'Salvar prioridade'}
            </button>
          )}
          {tipo === 'status' && (
            <button
              type="button"
              className="product-button product-button-primary"
              disabled={!podeGerir || salvando}
              onClick={() =>
                void onAtualizar(membro.id, {
                  statusMembro: membro.statusMembro === 'ativo' ? 'suspenso' : 'ativo',
                })
              }
            >
              {salvando
                ? 'Salvando…'
                : membro.statusMembro === 'ativo' ? 'Suspender acesso' : 'Reativar acesso'}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}

export default function OrganizacaoPessoas() {
  const { papel, email } = useOrganizacao()
  const { avisar } = useToast()
  const [membros, setMembros] = useState<Membro[]>([])
  const [carregando, setCarregando] = useState(true)
  const [falhou, setFalhou] = useState(false)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [dialogo, setDialogo] = useState<{ membro: Membro; tipo: DialogoTipo } | null>(null)
  const [salvando, setSalvando] = useState(false)

  const podeGerir = papel === 'proprietario' || papel === 'admin'

  const carregar = useCallback(async () => {
    setCarregando(true)
    setFalhou(false)
    try {
      const resposta = await fetch('/api/v1/organizacao/membros')
      if (!resposta.ok) throw new Error('organização indisponível')
      const corpo = (await resposta.json()) as { membros?: Membro[] }
      setMembros(Array.isArray(corpo.membros) ? corpo.membros : [])
    } catch {
      setFalhou(true)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    return membros.filter((membro) => {
      if (filtro === 'ativos' && membro.statusMembro !== 'ativo') return false
      if (filtro === 'suspensos' && membro.statusMembro !== 'suspenso') return false
      if (filtro === 'convidados' && membro.statusMembro !== 'convidado') return false
      if (!termo) return true
      return membro.nome.toLocaleLowerCase('pt-BR').includes(termo)
        || membro.email.toLocaleLowerCase('pt-BR').includes(termo)
    })
  }, [busca, filtro, membros])

  async function atualizar(id: string, dados: Partial<Pick<Membro, 'papel' | 'prioridade' | 'statusMembro'>>) {
    setSalvando(true)
    try {
      const resposta = await fetch(`/api/v1/organizacao/membros/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(dados),
      })
      if (!resposta.ok) {
        const erro = (await resposta.json().catch(() => null)) as { erro?: string } | null
        throw new Error(erro?.erro ?? 'Não foi possível atualizar a pessoa.')
      }
      const corpo = (await resposta.json()) as { membro: Membro }
      setMembros((atuais) => atuais.map((membro) => (membro.id === id ? corpo.membro : membro)))
      setDialogo(null)
      avisar('Pessoa atualizada.')
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não foi possível atualizar a pessoa.', 'erro')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <section className="product-card org-pessoas-cabecalho">
        <div className="product-section-heading">
          <div>
            <h2>Pessoas da organização</h2>
            <p>
              Papel define o que a pessoa pode fazer; prioridade organiza a fila de trabalho. São
              conceitos diferentes.
            </p>
          </div>
          <span className="product-status product-status-muted">{membros.length} pessoa(s)</span>
        </div>

        <div className="org-pessoas-ferramentas">
          <label className="org-busca">
            <Icon name="search" size={16} />
            <span className="sr-only">Buscar pessoa</span>
            <input
              type="search"
              value={busca}
              placeholder="Buscar por nome ou e-mail"
              onChange={(evento) => setBusca(evento.target.value)}
            />
          </label>
          <span className="product-help">Seu acesso: {PAPEL_ROTULO[papel]}</span>
        </div>

        <AbasAnimadas
          ariaLabel="Filtrar pessoas"
          ativo={filtro}
          aoSelecionar={(id) => setFiltro(id as Filtro)}
          itens={[
            { id: 'todos', label: 'Todas' },
            { id: 'ativos', label: 'Ativas' },
            { id: 'suspensos', label: 'Suspensas' },
            { id: 'convidados', label: 'Convidadas' },
          ]}
        />
      </section>

      <section className="product-card">
        {carregando ? (
          <div className="org-skeleton" role="status" aria-busy="true" aria-label="Carregando pessoas">
            <div className="skeleton org-skeleton-linha" />
            <div className="skeleton org-skeleton-linha" />
            <div className="skeleton org-skeleton-bloco" />
          </div>
        ) : falhou ? (
          <div className="product-disabled-note" role="alert">
            Não foi possível carregar as pessoas.
            <button type="button" className="product-button" style={{ marginLeft: 10 }} onClick={() => void carregar()}>
              Tentar novamente
            </button>
          </div>
        ) : visiveis.length === 0 ? (
          <div className="org-vazio">
            <span className="org-vazio-icone"><Icon name="users" size={22} /></span>
            <strong>Nenhuma pessoa encontrada</strong>
            <p>Ajuste a busca ou o filtro. Convites pendentes aparecem na área de Convites.</p>
          </div>
        ) : (
          <div className="org-lista-pessoas">
            <div className="org-lista-cabecalho" aria-hidden="true">
              <span>Pessoa</span><span>Papel</span><span>Prioridade</span><span>Status</span><span>Ações</span>
            </div>
            {visiveis.map((membro) => {
              const eu = membro.email === email
              return (
                <div className="org-linha-pessoa" key={membro.id}>
                  <div className="org-pessoa">
                    <span className="product-avatar">{iniciais(membro.nome)}</span>
                    <span className="org-pessoa-copia">
                      <strong>{membro.nome}{eu && <span className="org-voce"> você</span>}</strong>
                      <small>{membro.email}</small>
                    </span>
                  </div>
                  <span className="org-celula-rotulo" data-rotulo="Papel">
                    <span className="product-status product-status-muted">{PAPEL_ROTULO[membro.papel]}</span>
                  </span>
                  <span className="org-celula-rotulo" data-rotulo="Prioridade">
                    <span className={membro.prioridade === 'alta' ? 'org-prioridade is-alta' : membro.prioridade === 'baixa' ? 'org-prioridade is-baixa' : 'org-prioridade'}>
                      {PRIORIDADES.find((item) => item.valor === membro.prioridade)?.rotulo ?? 'Média'}
                    </span>
                  </span>
                  <span className="org-celula-rotulo" data-rotulo="Status">
                    <span className={membro.statusMembro === 'ativo' ? 'product-status' : 'product-status product-status-muted'}>
                      {STATUS_ROTULO[membro.statusMembro]}
                    </span>
                  </span>
                  <MenuMembro
                    membro={membro}
                    podeGerir={podeGerir}
                    onAbrir={(tipo) => setDialogo({ membro, tipo })}
                  />
                </div>
              )
            })}
          </div>
        )}
      </section>

      <aside className="product-notice" role="note">
        <span className="product-notice-icon"><Icon name="shield-check" size={17} /></span>
        <div>
          <strong>Permissão é verificada no servidor</strong>
          <p>
            Esconder um botão não autoriza nem protege nada. As APIs continuam validando papel,
            status e vínculo com a organização em cada operação.
          </p>
        </div>
      </aside>

      {dialogo && (
        <DialogoMembro
          membro={dialogo.membro}
          tipo={dialogo.tipo}
          podeGerir={podeGerir}
          podePromoverProprietario={papel === 'proprietario'}
          salvando={salvando}
          onFechar={() => setDialogo(null)}
          onAtualizar={atualizar}
        />
      )}
    </>
  )
}

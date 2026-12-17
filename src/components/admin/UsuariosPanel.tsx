'use client'

import { useMemo, useState } from 'react'

export type UsuarioAdminLinha = {
  id: string
  nome: string
  email: string
  empresa: string
  papel: string
  statusMembro: string
  criadoEmLabel: string
  verificado: boolean
}

const PAPEIS: Record<string, string> = {
  proprietario: 'Proprietário',
  admin: 'Administrador',
  colaborador: 'Colaborador',
  leitor: 'Leitor',
}

const STATUS: Record<string, string> = {
  ativo: 'Ativo',
  suspenso: 'Suspenso',
  convidado: 'Convidado',
  pendente: 'Pendente',
  inativo: 'Inativo',
}

function rotulo(mapa: Record<string, string>, valor: string) {
  return mapa[valor] ?? valor
}

/** Lista os usuários cadastrados, com busca por nome, e-mail ou organização. */
export default function UsuariosPanel({
  usuarios,
  limite = 500,
}: {
  usuarios: UsuarioAdminLinha[]
  limite?: number
}) {
  const [busca, setBusca] = useState('')
  const termo = busca.trim().toLowerCase()

  const filtrados = useMemo(
    () =>
      usuarios.filter(
        (usuario) =>
          !termo ||
          [usuario.nome, usuario.email, usuario.empresa, usuario.papel, usuario.statusMembro].some(
            (valor) => valor.toLowerCase().includes(termo),
          ),
      ),
    [usuarios, termo],
  )

  return (
    <>
      <form className="admin-filtros" onSubmit={(evento) => evento.preventDefault()}>
        <label>
          Pesquisar usuários
          <input
            name="q"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            placeholder="Nome, e-mail ou organização"
          />
        </label>
        {busca && (
          <button
            type="button"
            className="admin-filtro-limpar"
            onClick={() => setBusca('')}
          >
            Limpar
          </button>
        )}
      </form>

      <section className="admin-card">
        <header>
          <h2>Usuários cadastrados</h2>
          <span>{filtrados.length} de {usuarios.length} usuário(s)</span>
        </header>
        {usuarios.length === 0 ? (
          <p className="admin-vazio">Nenhum usuário cadastrado ainda.</p>
        ) : filtrados.length === 0 ? (
          <p className="admin-vazio">Nenhum usuário encontrado para a busca.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Organização</th>
                <th>Papel</th>
                <th>Status</th>
                <th>Criado em</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((usuario) => (
                <tr key={usuario.id}>
                  <td>
                    <strong className="admin-usuario-nome">{usuario.nome}</strong>
                    <small
                      className={
                        usuario.verificado
                          ? 'admin-usuario-verificado'
                          : 'admin-usuario-nao-verificado'
                      }
                    >
                      {usuario.verificado ? 'E-mail verificado' : 'E-mail não verificado'}
                    </small>
                  </td>
                  <td>{usuario.email}</td>
                  <td>{usuario.empresa}</td>
                  <td>
                    <span className="admin-usuario-pill">
                      {rotulo(PAPEIS, usuario.papel)}
                    </span>
                  </td>
                  <td>
                    <span className={`admin-usuario-pill is-${usuario.statusMembro}`}>
                      {rotulo(STATUS, usuario.statusMembro)}
                    </span>
                  </td>
                  <td>{usuario.criadoEmLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="admin-nota">
          Todas as contas da tabela de usuários, da mais recente para a mais antiga. Contas
          alternativas, de teste ou preview também aparecem nesta lista.
          {usuarios.length >= limite
            ? ` Exibindo até ${limite} contas mais recentes.`
            : ''}
        </p>
      </section>
    </>
  )
}

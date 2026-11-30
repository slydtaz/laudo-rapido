# SQL injection audit and database query hardening

## Goal

Prove that every value originating from a request, uploaded file, URL, account, or stored user content is treated as data, never executable SQL. Audit the complete server-side data-access surface and add regression tests.

## Inventário executado (30/11/2026)

Varredura com `rg` em todo `src/` procurando `sql.raw`, `sql.identifier`, `db.execute`, `.unsafe(`, `.orderBy(`, `ORDER BY` e todos os métodos de query builder em `db`/`tx`. Resultado: 19 chamadas `db.*` (5 abrem transação), 5 escritas via `tx.*` e 3 `banco.execute` no runner de migrações. Nenhuma consulta monta SQL por concatenação de string e nenhuma aceita `sort`, `order`, coluna, tabela ou limite vindo da requisição.

| Arquivo | Acesso | Valores | Identificador / ordenação |
|---|---|---|---|
| `src/lib/auth/conta.ts` | `select`, `insert`, `update`, `delete`, 4 `transaction` | `eq()` com e-mail normalizado e id; `values()`/`set()` tipados | Nenhum dinâmico |
| `src/lib/auth/session.ts` | `insert`, `delete` | `inArray(sessoes.id, [token, hash])` | Nenhum |
| `src/lib/auth/tokens.ts` | `insert`, `select`, `update`, `transaction` | `eq()` por hash do token | `orderBy(desc(tokensAuth.criadoEm))`, coluna do schema |
| `src/lib/auth/rate-limit.ts` | `delete`, `insert … onConflictDoUpdate` | Template `sql` com colunas do schema, constante numérica e `chave` HMAC parametrizada | Regex e `interval` estáticos |
| `src/lib/visita/service.ts` | `select` | `eq(visitas.empresaId, empresaId)` | Nenhum |
| `src/lib/visita/sync.ts` | `transaction`, `insert`, `select` | `values()` tipados; `and(eq(), eq())`; `onConflictDoNothing({ target })` | Alvo vem do schema |
| `src/lib/visita/publico.ts` | `select` | `eq()` por token | `orderBy(asc(fotos.capturadoEm))`, coluna do schema |
| `src/app/api/v1/visitas/[id]/pdf/route.ts` | 4 `select` | `eq()` por id e por `empresaId` da sessão | Nenhum |
| `src/lib/db/migrar.ts` | 3 `banco.execute` | 2 templates com `sql.identifier()` sobre literais/constante e `${nome}` parametrizado; 1 `sql.raw()` com o conteúdo de `migrations/*.sql` | `sql.identifier` só com literal ou constante do módulo |

O único `sql.raw` é o runner de migrações. O argumento é o conteúdo de arquivos versionados lidos de `migrations/`, filtrados para arquivos regulares com extensão `.sql` (symlinks descartados). A função não recebe `Request`, `params` nem corpo de requisição.

Erros de banco não são devolvidos ao cliente: as rotas capturam apenas os erros tipados da própria aplicação (`TamanhoMidiaExcedido`, `ImagemInvalida`, `ModeloNaoEncontrado`) e devolvem mensagem genérica para qualquer outra falha (`sync` responde 502 sem detalhe).

## Audit locations

Start with every file under `src/lib/db/`, `src/lib/auth/`, `src/lib/visita/`, `src/lib/configuracao/`, and every `src/app/api/**/route.ts` handler. Search for:

- `sql.raw`, `sql.raw(...)`, `db.execute()`, driver-level `unsafe()`, raw query strings, and string concatenation/interpolation used to build SQL.
- Dynamic `ORDER BY`, column/table names, filter expressions, joins, pagination, JSON-path expressions, and migration helpers.
- Query parameters and request-body values that reach database operations.

## Required implementation rules

1. Use Drizzle query builders or parameterized placeholders for every dynamic value.
2. SQL identifiers cannot be parameterized. Resolve dynamic table/column/sort options through explicit server-side allowlists and fixed query fragments; never interpolate a raw user string as an identifier.
3. Never attempt to make unsafe SQL safe by stripping quotes, escaping a payload with ad-hoc regex, or blocking a few known keywords.
4. Keep migration SQL static and reviewed. Never append request data to migration/query text.
5. Keep authorization and tenant predicates in the query itself where practical, so resource lookup and ownership validation are atomic.
6. Validate types, ranges, and enums at the API boundary, but treat validation as additional defense, not as a replacement for parameterization.
7. Do not return raw database errors to clients; log only safe diagnostic metadata without credentials or personal data.

## Implemented hardening in this PR

- `tests/sql-injection-hardening.test.ts` restricts `sql.raw` to the migration runner, forbids driver `.unsafe()` calls in application source, and rejects any `sql.identifier()` argument that is neither a literal nor the module constant.
- An API-level injection-shaped string test creates a model using a SQL-looking name and confirms it is stored literally, the existing `usuarios` table remains present, and the tenant comes from the validated session rather than the JSON body.
- The migration runner accepts only regular files ending in `.sql`, so a symbolic link in the migrations directory is not treated as a migration.

## Regression tests

- Insert payload-shaped strings such as quotes, boolean expressions, comment markers, semicolons, and DDL-looking text as ordinary values; verify they are stored or rejected as data and do not alter query structure.
- Verify malicious filter, sort, page, and identifier values are rejected by allowlists.
- Confirm expected records only are returned for injection-shaped email, names, search text, model fields, and visit JSON.
- Verify all existing tables, rows, and tenant boundaries remain intact after negative tests.

## Acceptance criteria

- Every dynamic SQL path is documented and parameterized or allowlisted.
- No user-controlled string reaches `sql.raw`, driver-level unsafe execution, or SQL identifier interpolation.
- Tests demonstrate that common SQL injection payloads cannot change predicates, bypass tenant filters, or execute additional statements.
- CI, production build, and preview smoke tests pass.

## Evidências (30/11/2026)

- `pnpm test -- --maxWorkers=4` → suíte completa, exit 0.
- `pnpm build` → compilação e geração de páginas estáticas, exit 0.
- Prova RED do novo teste de identificador: trocar `sql.identifier('nome')` por `sql.identifier(nome)` em `migrar.ts` faz `só aceita identificador literal ou constante em sql.identifier` falhar; revertido, volta a passar.

## Important qualification

An ORM reduces risk but does not prove the application is immune. The inventory above covers every current data-access site under `src/`; it does not cover future code, generated SQL from a library, or the database host configuration. The tests guard the shapes that would reopen the hole: raw SQL outside the migration runner, driver-level unsafe calls, and non-literal identifiers.

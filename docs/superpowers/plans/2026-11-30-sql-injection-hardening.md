# SQL injection audit and database query hardening

## Goal

Prove that every value originating from a request, uploaded file, URL, account, or stored user content is treated as data, never executable SQL. Audit the complete server-side data-access surface and add regression tests.

## Initial repository observations

- The application uses Drizzle ORM through `src/lib/db/client.ts`.
- A repository-wide inventory of application source found one `sql.raw` call: the migration runner in `src/lib/db/migrar.ts`. It executes checked-in `migrations/*.sql`; it is not called with request values. The runner now filters directory entries to regular files, excluding symbolic links.
- Reviewed authentication and visit endpoints use Drizzle predicates such as `eq()`, `and()`, `gt()`, and `inArray()`, which parameterize values.
- The shared auth and tenant helpers contain one SQL template expression for a UUID-to-text comparison. It uses Drizzle's parameter interpolation and must remain parameterized.
- A targeted GitHub code-search attempt did not establish a repository-wide absence of raw SQL. Therefore, do not claim that the project is SQL-injection-free until all query construction sites have been inventoried.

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

- `tests/sql-injection-hardening.test.ts` restricts `sql.raw` to the migration runner and forbids driver `.unsafe()` calls in application source.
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

## Important qualification

An ORM reduces risk but does not prove the application is immune. This PR must report the exact files and query paths audited, explicitly list any exceptions, and avoid declaring complete protection until that inventory is actually finished.

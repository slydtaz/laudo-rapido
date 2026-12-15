# Progresso — Architect 2026-12-14

Fonte de verdade operacional. Atualizar a cada fase. O resumo de compactação deve apontar para este arquivo.

## Fase atual

- **Fase 0 — concluída:** pedido salvo, backup verificado, inventário inicial de ferramentas.
- **Fase 1 — bloqueada parcialmente:** painel admin precisa de decisões/credenciais humanas (senha e OAuth) e da referência visual do Doop. O restante da fase 1 (réplica, contraste, rodapé/abas/tutorial) já está implementado no protótipo e validado.

## Backup verificado

- Diretório: `C:\Users\MARY\Documents\GITHUB\laudo-rapido-backups\2026-12-14-architect`
- Protótipo: `prototipo\` — 389 arquivos copiados (sem `node_modules`, `.next`, `graphify-out`).
- Histórico Git: `repo.bundle` — `git bundle verify` confirmou histórico completo.
- Segredos locais: `env\.env.local` (fora do repositório; nunca versionar).
- Manifesto: `MANIFEST.sha256` — 392 arquivos, 0 erros.
  - SHA256 do manifesto: `d55dc011533149e63aae27b9d418db75daa1309a12afd4fb7fedba7bfd2af4eb`
- Restauração de teste: cópia em temp com 389 arquivos; hashes de `package.json`, `src/lib/auth/acesso.ts` e `src/app/api/v1/visitas/[id]/pdf/route.ts` idênticos; pasta temporária removida.
- **Decisão:** backup considerado íntegro para iniciar alterações locais.

## Estado do protótipo

- Workspace: `C:\Users\MARY\Documents\GITHUB\laudo-rapido-pr40`
- Branch: `integration/doop-semi-main`
- Último commit: `4bda430`
- Mudanças não commitadas: contraste/tokens, tutorial, rodapé, abas, gradiente parado, StatusBanco, comentários idempotentes (0021), docs.
- Preview local: `http://localhost:3100` (`next start`), sessão Brave aberta e logada com a conta sintética.
- Banco: preview remoto, schema separado, login DML-only; migrações 0019/0020/0021 não aplicadas.
- `.env.local` contém apenas: `DATABASE_URL`, `PREVIEW_DB_SCHEMA`, `EMAIL_PERMITIDO`, `SESSION_SECRET`.

## Inventário de ferramentas (2026-12-14)

Presentes:
- `gitleaks` (winget)
- `semgrep` (pip)
- `git`, `node`, `npm`, `rg`, `curl`

Ausentes:
- `pg_dump`, `psql`, `docker`
- `nmap`, `nuclei`, `ffuf`, `nikto`, `sqlmap`, `zap/zaproxy`, `trufflehog`
- Nenhum runtime local de modelos; política cloud-only mantida.

## Referência visual do admin (Doop)

- Canvas: `LaudoRápido | Redesign UI` (`K1Vp6nQmX4`).
- Frame desktop: `01 · Admin console` (`SFajPAZLGX`, 1280×1050).
- Frame mobile: `03 · Admin console mobile` (`hXQqRrbyf5`, 390×1607).
- Estrutura: rail 224px, topbar, abas (Visão geral, Tráfego e IPs, Eventos, APIs, Usuários, Integridade, Auditoria), KPIs, gráfico de requisições, eventos recentes, resposta a incidentes, tabela e log.
- Style guide do canvas: `laudorapido-ui-system` (grafite + ultravioleta, Manrope/DM Sans, cards 12–16px, foco visível).
- Decisão: usar o layout do frame, mas com os tokens do app (8 paletas, `--brand` etc.) para manter a consistência exigida no §4.

## Artefatos criados

- `docs/architect/2026-12-14-paridade.md` — checklist réplica × produção.
- `scripts/admin-senha.ps1` — define a senha do admin com input oculto e grava apenas o hash argon2.
- `.env.admin.example` — variáveis do admin (sem secrets).
- Backup: `C:\Users\MARY\Documents\GITHUB\laudo-rapido-backups\2026-12-14-architect`.

## Bloqueios humanos necessários (fase 1)

1. **Senha do painel admin:** definir com o usuário (ou autorizar geração forte e exibição única). Não será gravada em texto no repositório.
2. **OAuth Google:** `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` com callback local autorizado.
3. **OAuth GitHub:** criar OAuth App, informar `GITHUB_CLIENT_ID`/`GITHUB_CLIENT_SECRET`; usuário GitHub `slydtaz`.
4. **Regra de fatores:** confirmar se o admin exige **Google + GitHub + senha** (3 fatores) ou **qualquer provedor + senha** (2 fatores).
5. **Referência Doop:** canvas/frame do modelo de tela admin; autorização para inspecionar os designs.

Sem esses itens o painel pode ser construído em modo fail-closed (não acessível), mas não testado de ponta a ponta.

## Próximos passos (ordem)

1. Inspecionar o design admin no Doop (`get_guide` → `get_canvas` → frame relevante).
2. Criar a especificação do painel admin (ameaças, modelo de dados, fluxo de 3 fatores, IP/blocklist/auditoria) e revisar com subagente.
3. Implementar migrations + APIs + UI do admin em modo fail-closed; rodapé/abas/tutorial já prontos.
4. Montar checklist de paridade réplica × produção; subagentes `explore`/`review`.
5. Avaliar licenças e instalar ferramentas (winget/pip/go) somente com origem verificada.
6. Integrar ferramentas apontando para `127.0.0.1:3100`; validar cada uma com teste inofensivo.
7. Rodar testes individuais e simultâneos; relatório de achados; corrigir e re-testar.
8. Gitleaks/semgrep no histórico; relatório mascarado; **nenhuma revogação sem aprovação**.
9. Relatórios final completo e simplificado.

## Decisões e limites

- Ataques somente em localhost/réplica. Produção e terceiros intocados.
- Sem commit/push/deploy sem pedido explícito.
- Sem revogação real de chave; no máximo simulação local.
- Sem secrets em relatórios, logs, commits ou arquivos versionados.
- Não reescrever em Rust/outra linguagem sem perfil e evidência; medir antes.
- Manter o servidor de preview funcionando para o usuário.

## Arquivos e comandos desta fase

- Criado `.opencode-requests/2026-12-14-architect.md`.
- Criado `docs/architect/2026-12-14-progresso.md`.
- Backup: `robocopy` + `git bundle create` + `Get-FileHash -LiteralPath` + restauração em temp.
- Verificação: `git bundle verify`; contagem 389/389; 3 hashes de amostra iguais.

## GitHub OAuth do admin — 2026-12-14

Implementado:
- `GET /api/v1/admin/auth/github` (início) e `.../callback` (troca + allowlist + fator).
- Helpers em `src/lib/admin/`: `config.ts`, `token.ts`, `ip.ts`, `github.ts`, `sessao.ts`.
- Página mínima `/admin/login` e stub `/admin`, com `/admin` redirecionando para login sem sessão.
- Logout `POST /api/v1/admin/auth/logout`.
- Middleware libera `/admin` e `/api/v1/admin` no Edge; os guards são server-side.
- Headers: `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`.
- `.env.local` tem `GITHUB_CLIENT_ID=` e `GITHUB_CLIENT_SECRET=` vazios; sem eles a rota responde 503.
- Guia para criar o app depois: `docs/architect/2026-12-14-admin-github.md`.

Validação:
- Sem config: `GET /api/v1/admin/auth/github` → 503 JSON; `/admin/login` → 200; `/admin` → 307 `/admin/login`.
- Com config dummy em servidor de teste (porta 3101): → 307 para `https://github.com/login/oauth/authorize` com `client_id`, `redirect_uri`, `scope=read:user user:email`, `state` e `allow_signup=false`.
- Servidor de teste parado; preview principal segue em `127.0.0.1:3100` (health 200).
- `npx vitest run tests/admin-github.test.ts`: 11/11.
- `next build` concluído (BUILD_ID `r3qRp_pza3TAFxjQdoriD`).

Senha do admin: gerada e exibida uma única vez no chat, conforme escolha do usuário; somente o hash argon2 está em `.env.local`. O formulário de senha ainda não foi implementado.

Próximo: criar o app GitHub, preencher os secrets, implementar Google + senha + dashboard/auditoria.

### Validação adicional — rota GitHub

- Sem secrets reais: `GET /api/v1/admin/auth/github` → **503** JSON; `/admin/login` → **200**; `/admin` sem sessão → **307** para `/admin/login`.
- Servidor de teste isolado (porta 3101) com `GITHUB_CLIENT_ID=dummy` e `GITHUB_CLIENT_SECRET=dummy`: `GET /api/v1/admin/auth/github` → **307** para `https://github.com/login/oauth/authorize` com `client_id`, `redirect_uri`, `scope=read:user user:email`, `state` e `allow_signup=false`. Nenhum secret real foi usado; servidor de teste encerrado.
- Headers do admin: `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, `X-Frame-Options: DENY`.
- Build de produção concluído; preview em `http://127.0.0.1:3100` com health 200.
- `tests/admin-github.test.ts`: 11/11.
- **Decisão:** app GitHub e secrets ficam para depois, conforme pedido; a rota falha fechada até lá.

## Admin funcional — 2026-12-14 (Google + senha + dashboard)

- **Google OAuth:** reaproveitado o client existente "Laudo Rapido" (projeto `augmented-world-432719-v7`).
  - Redirect URI extra salvo: `http://localhost:3100/api/v1/admin/auth/google/callback`.
  - Novo client secret criado no mesmo client; valor apenas em `.env.local` (não em relatório).
  - `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` configurados.
  - Rota `/api/v1/admin/auth/google` → 307 para o Google; callback → fator `google`.
- **GitHub OAuth App:** criado `LaudoRápido Admin (local)` (id 4113686), callback `http://localhost:3100/api/v1/admin/auth/github/callback`.
  - `GITHUB_CLIENT_ID` gravado em `.env.local`.
  - **Bloqueio:** GitHub exigiu sudo/2FA para gerar o client secret; `GITHUB_CLIENT_SECRET` continua vazio. A rota segue **503** até o secret ser gerado e colado.
  - `ADMIN_FATORES=google,senha` temporariamente; voltar para `google,github,senha` depois do secret.
- **Senha:** hash argon2 gerado; como o valor com `$` era truncado pelo parser de `.env` (19 chars), o hash agora é gravado em **base64url** (`ADMIN_PASSWORD_HASH_B64`). Login com Google + senha validado no navegador.
- **Dashboard `/admin`:** visão geral (empresas/usuários/visitas/IPs), saúde, integrações, usuários recentes; abas Tráfego e IPs, APIs, Auditoria.
- **IP tracking/bloqueio:** store local `.data/admin` (eventos/bloqueios), IP mascarado + HMAC; formulário bloqueia/desbloqueia; evento auditado. Testado `203.0.113.99` → bloqueado → desbloqueado.
- **Auditoria:** login Google/senha, falhas, limite, bloqueio/desbloqueio. Testado no dashboard.
- **Sessão admin:** cookie `sessao_admin` HttpOnly/SameSite=Strict/8h; fatores exigidos; logout.
- **Validação:** build de produção OK; `/admin/login` 200; `/api/v1/admin/auth/google` 307; `/api/v1/admin/auth/github` 503; dashboard e ações testados no navegador.
- **Pendências:** secret do GitHub (2FA), trocar `ADMIN_FATORES` para 3 fatores, store em Postgres para produção, auditoria de segurança/pentest e relatórios.

## Ajustes de UI admin + GitHub no login normal — 2026-12-14

- Admin agora full-width (removido `max-width:1024px` do `main` global que espremia a tela), um único menu lateral (abas duplicadas do topo removidas), link "Configurações do site" e uso dos tokens/preferências do site.
- Dashboard com KPIs reais (empresas, usuários, visitas, laudos entregues, assinaturas, MRR estimado), gráfico de 14 dias (visitas x assinaturas) e distribuição de planos; consultas toleram tabela ausente (fallback).
- GitHub OAuth normal:
  - `GET /api/v1/auth/github` + `/api/v1/auth/github/callback`.
  - Tabela `identidades_oauth` (migração `0022_identidades_oauth.sql`) — não mexe em `usuarios.google_sub`; permite Google + GitHub no mesmo usuário.
  - `vincularOuCriarGithub` em `src/lib/auth/conta.ts`.
  - Botões `BotaoGitHub` no login e registro normais; i18n `githubContinuar` nos 5 idiomas.
  - Mesmo OAuth App do admin recebeu o callback normal; `GITHUB_CLIENT_SECRET` continua pendente (2FA).
  - **Bloqueios:** secret GitHub (2FA) e migração 0022 não aplicada no preview (DML-only). Sem isso a rota normal retorna 503 / erro tratado.
- Revisão de segurança do admin aplicada:
  - Sessão vinculada ao IP (`exigirAdmin`), bloqueio checado nos callbacks, `jti` + revogação no logout, TTL 8h.
  - Rate limit de senha persistente em `.data/admin/tentativas.json`.
  - IP validado com `net.isIP`, `x-vercel-forwarded-for`/proxy explícito, máscara IPv6 corrigida.
  - Middleware protege `/admin` e `/api/v1/admin` pelo cookie `sessao_admin` (login/OAuth públicos).
  - Cookie Secure fora de localhost em produção; GitHub admin rejeita conta sem 2FA quando o campo vem `false`.
  - Testes `admin-github`, `middleware`, `i18n`, `migrar`: 29/29.
- Servidor em `http://127.0.0.1:3100` (health 200), build de produção OK.

## GitHub secret + admin 3 fatores — 2026-12-14

- `GITHUB_CLIENT_SECRET` preenchido pelo dono; não foi exposto em relatório/chat.
- `ADMIN_FATORES=google,github,senha` ativado.
- Login admin completo validado no navegador: GitHub → Google → senha → dashboard.
- Rotas GitHub admin e normal retornam 307 para o GitHub com callbacks distintos:
  - admin: `/api/v1/admin/auth/github/callback`
  - normal: `/api/v1/auth/github/callback`
- Dashboard mostra `✓ GitHub OAuth`; auditoria registra `fator github confirmado`.
- Normal GitHub login: botão em `/login` e `/registro`; início do fluxo OK.
  - **Pendência:** aplicar `migrations/0022_identidades_oauth.sql` em banco com DDL. O preview é DML-only; sem a tabela, o callback normal falha de forma tratada.
  - O e-mail primário verificado do GitHub também precisa passar na allowlist (`EMAIL_PERMITIDO`).
- UI admin: full width, um menu lateral, link “Configurações do site”, KPIs (inclui MRR estimado), gráfico de 14 dias e distribuição de planos; fallback honesto quando `planos_empresa` não existe.
- Segurança: IP binding, jti/revogação, rate limit persistente, `net.isIP`, middleware admin, Secure cookie e 2FA GitHub.
- Testes direcionados: 29/29; build de produção OK; servidor `http://127.0.0.1:3100` health 200.

## Entrada do admin, 404 e card da home — 2026-12-14

- `/admin` e `/admin/login` **sem sessão admin, sem pendente e sem token de entrada** retornam **404** (não revelam o login).
- O dono entra por um **card pequeno na home**, renderizado somente se a conta comum for:
  - o e-mail de `ADMIN_EMAILS` (`macedoartur1250@gmail.com`), ou
  - uma identidade GitHub do próprio usuário com login em `ADMIN_GITHUB_LOGINS` (`slydtaz`).
- O card chama `/api/v1/conta/admin/entrada`, que gera um token HMAC de 15 min na hora do clique e redireciona para `/admin/login?acesso=...`.
- Token inválido/ausente em `/admin/login` → **404**; token válido → login. O painel continua exigindo **Google + GitHub + senha**.
- Subrotas desconhecidas de `/admin` → **404** (catch-all).
- `scripts/admin-entrada.ps1` gera um link avulso de 15 min caso o card não apareça na conta local.
- Testes manuais: `/admin` 404, `/admin/login` 404, token válido 200, `/api/v1/conta/admin` para a conta preview `{admin:false}`, `/api/v1/conta/admin/entrada` 404.
- Sessão admin de 3 fatores continua válida (fetch `/admin` 200 no navegador com cookie).

## Ban permanente, técnico, sessão volátil e card — 2026-12-14

- **Ban permanente:** duração `Permanente` grava `expiraEm: null`; tabela mostra criado em, expira/permanente, autor e prefixo do hash.
- **Aba Técnico:** runtime (Node/plataforma/ambiente/commit/uptime/memória), banco e latência, última migração, fatores/expiração/hash de IP da sessão, store, host e user-agent.
- **Sessão admin volátil:**
  - Cookie `sessao_admin` agora é cookie de sessão (sem `Max-Age`): fechar o navegador exige login.
  - Middleware apaga os cookies do admin ao **navegar** (documento ou RSC de clique) para qualquer página fora de `/admin`; prefetch e fetches de fundo (ex.: `/api/health`) não apagam.
  - `AdminLock` chama `/api/v1/admin/auth/lock` quando a aba fica oculta e, ao voltar, redireciona para `/`; precisa entrar de novo.
  - Diagnóstico: o polling `/api/health` do StatusBanco estava limpando cookies a cada requisição; corrigido restringindo a limpeza a navegação real.
- **Card da home:** visível para `ADMIN_EMAILS` + `ADMIN_CARD_EMAILS=preview@laudorapido.dev`; botão usa `/api/v1/conta/admin/entrada`, que gera token de 15 min na hora. A conta preview vê o card; o painel continua exigindo 3 fatores.
- **Normal GitHub:** rotas 307; botão no login/registro; pendente aplicar `0022_identidades_oauth.sql` e allowlist de e-mail.
- Testes 30/30; build OK; servidor `http://localhost:3100` health 200; `/admin` e `/admin/login` sem token/sessão → 404.

## Gráficos técnicos, filtros e buscas — 2026-12-14

- Visão geral: filtro de período **7d / 14d / 30d** no gráfico de visitas × assinaturas (query parametrizada, sem SQL dinâmico).
- Aba Técnico: novos gráficos — eventos por severidade, eventos por tipo (top 6), eventos por dia (14 dias), visitas por status e usuários por papel; mantém runtime, banco/migração, sessão, store e requisição.
- Aba Auditoria: busca por texto (tipo/detalhe/IP/hash) + filtros de tipo e severidade; contador “X de Y eventos”; limpar filtros.
- Aba Tráfego e IPs: busca em bloqueios (IP mascarado, hash, motivo, autor) + contador; mantém bloqueio permanente e desbloqueio.
- Validação SSR com sessão admin assinada: `/admin`, `?aba=tecnico`, `?aba=auditoria&q=login&severidade=info`, `?aba=ips&q=203`, `?aba=visao&periodo=30` → 200 com os marcadores esperados.

## Categorias de segurança, honeypot e filtros — 2026-12-14

- Categorias de evento: `ataque-login`, `acesso-db`, `secrets`, `acesso-negado`, `bloqueio-ip`, `oauth`, `sistema`.
- Mapeamento automático de eventos antigos por `tipo`; novos eventos gravam categoria.
- **Honeypot/sondagem:** middleware reescreve caminhos como `/.env`, `/.git`, `/phpmyadmin`, `/wp-admin`, `/api/v1/secrets`, `/api/v1/db` para `/api/v1/seguranca/sonda`, que registra `secret-sonda`/`db-sonda` (categoria `secrets`/`acesso-db`) e responde 404.
- **DB falhou:** `/api/health` registra `db-falha` (categoria `acesso-db`) com deduplicação de 5 min.
- **Acesso negado:** tentativa em `/api/v1/conta/admin/entrada` por conta não autorizada registra `acesso-negado` (dedupe 60s) e responde 404.
- Auditoria: filtros por **categoria**, tipo, severidade e busca; tabela mostra categoria.
- Técnico: gráfico **Eventos por categoria** além de severidade, tipo, dia, visitas e usuários.
- Testes: middleware/admin 20/20; sondagem `/.env`, `/.git/config`, `/phpmyadmin`, `/api/v1/secrets` → 404; auditoria `categoria=secrets` mostrou `secret-sonda`.
- Build OK; servidor `http://localhost:3100` health 200.

## Velocidade do painel admin — 2026-12-14

- **Diagnóstico:** o pooler do banco responde ~130ms por ida e volta; `/admin` fazia ~8 idas sequenciais (contagens, planos, atividade, `select 1`, migração, recentes, depois arquivos) e levava ~1,2s em qualquer aba/período.
- **Uma rodada só:** todas as consultas e leituras do painel agora disparam juntas em `Promise.allSettled`; contagens + distribuição por status/papel viraram uma única consulta SQL com subconsultas/`json_agg`. Atividade passou a buscar 30 dias de uma vez.
- **Store em memória:** `src/lib/admin/store.ts` ganhou cache por `mtime`/tamanho para `eventos.json`, `bloqueios.json`, `revogados.json`, `tentativas.json` (com `structuredClone` para isolar mutações) e grava JSON compacto em vez de indentado.
- **Abas sem recarregar:** novo `AdminShell` (client) recebe os 5 painéis já renderizados pelo servidor e alterna visibilidade no cliente; a URL é atualizada com `history.replaceState` (`aba`), sem nova requisição. Trocar de aba limpa filtros/avisos da URL.
- **Período do gráfico sem recarregar:** `AtividadeChart` (client) recebe os 30 dias e filtra 7d/14d/30d em memória; atualiza `periodo` na URL sem navegação.
- **Busca e filtros instantâneos:** `AuditoriaPanel` (categoria, tipo, severidade, texto) e `BloqueiosPanel` (IP/hash/motivo/autor) filtram no cliente, mantêm `q`/filtros na URL e preservam as server actions de bloquear/desbloquear (incluindo `Permanente`).
- **Links:** “Configurações do site” e “Ver tudo” com `prefetch={false}`.
- **Resultado medido (SSR com sessão admin):** `/admin` e todas as abas caíram de ~1,2s para **~315ms** por requisição (primeira conexão fria do processo ~1,5s). No navegador: trocar aba/período/filtro não recarrega a página (marcador em `window` preservado), URL acompanha (`aba`, `periodo`, `categoria`, `q`).
- **Testes:** novo `tests/admin-performance.test.tsx` (AdminShell, AtividadeChart, AuditoriaPanel, BloqueiosPanel) — 4 testes; suíte direcionada 35/35; status 404/200 e sondas revalidados; build OK; servidor health 200.

## EM ANDAMENTO — Feedback + MCP do site (pausado em 2026-12-14)

Pedido: nova aba de feedback (erros/melhorias/reclamações) enviando e-mail para o e-mail do LaudoRápido + MCP do site conectado no OpenCode (eventos, atividade suspeita, banir/desbanir IP, relatos etc.).

### Já feito (não commitado)
- **Make (externo):** novo cenário `LaudoRapido - Relatos e Feedback` (id 7442964, time 3493814), ativo: webhook → Gmail pela conexão `Suporte LaudoRápido` (suporte.laudorapido@gmail.com) → `macedoartur1250@gmail.com`. E-mail de teste entregue e confirmado no Gmail MCP (conta `pessoal`).
- **`.env.local`:** adicionadas `RELATOS_EMAIL=macedoartur1250@gmail.com` e `RELATOS_EMAIL_WEBHOOK_URL` (URL do webhook do novo cenário; não commitar).
- **Dependência:** `@modelcontextprotocol/sdk` adicionada em devDependencies via `corepack pnpm add -D` (package.json/pnpm-lock alterados).
- **Arquivos criados:** `src/lib/relatos/store.ts`, `src/lib/relatos/email.ts`, `src/lib/relatos/tipos.ts`, `src/app/(app)/feedback/acoes.ts`, `src/app/(app)/feedback/page.tsx`, `src/components/FormularioFeedback.tsx`.
- **Alterados:** `src/components/Icon.tsx` (ícone `message-square`), `src/components/NavegacaoApp.tsx` (item `/feedback` no grupo Conta), `src/lib/i18n/dicionario.ts` (chaves `navFeedback` + `feedback*` nos 5 idiomas).

### Falta terminar
1. CSS da página `/feedback` (classes `feedback-page`, `feedback-card`, `feedback-form`, `feedback-categoria*`, `feedback-campo`, `feedback-textarea`, `feedback-dica`, `feedback-rodape`, `feedback-enviar`, `feedback-erro`, `feedback-sucesso*`, `feedback-honeypot`, `feedback-pagina`) em `src/app/globals.css`.
2. Admin: nova aba `relatos` em `src/app/admin/page.tsx` (adicionar `listarRelatos` ao Promise.allSettled, painel client `RelatosPanel.tsx`, KPI/contagem), ação `atualizarRelato` em `src/app/admin/acoes.ts`, categoria `relatos` em `src/lib/admin/eventos.ts`, CSS.
3. **MCP do site (ainda NÃO criado):** `mcp/laudo-admin/server.ts` com `@modelcontextprotocol/sdk` (`McpServer`, `StdioServerTransport`, imports `@modelcontextprotocol/sdk/server/mcp.js` e `.../server/stdio.js`), carregar `.env.local`/`chdir` para a raiz, tools: `laudo_resumo`, `laudo_eventos`, `laudo_atividade_suspeita`, `laudo_bloqueios`, `laudo_bloquear_ip`, `laudo_desbloquear_ip`, `laudo_relatos`, `laudo_atualizar_relato`, `laudo_usuarios`, `laudo_saude`; registrar em `~/.config/opencode/opencode.json` (seção `mcp.servers`, fazer backup antes).
4. Testes (`tests/relatos.test.ts`, teste do MCP via SDK Client + StdioClientTransport), `npm run build`, reiniciar servidor, validar formulário, e-mail real, aba admin e MCP. Atualizar `.env.example`/docs.

### Estado do servidor
- Servidor `next start` na porta 3100 (PID 16960) está com o build anterior (`build-admin27`); as mudanças acima ainda não foram buildadas/testadas. Pedido original salvo em `.opencode-requests/2026-12-14-architect.md`.

## CONCLUÍDO — Feedback + MCP do site (2026-12-14)

- **Página `/feedback`** no grupo Conta (desktop e mobile), client component com `useActionState`: categoria (Erro/Melhoria/Reclamação/Outro), assunto, descrição, e-mail opcional, página atual, honeypot, limite de envios, validação Zod e tradução nos 5 idiomas. CSS próprio em `globals.css`.
- **Store e e-mail:** `src/lib/relatos/store.ts` (`.data/admin/relatos.json`, cache por mtime, status `novo/em-analise/resolvido/arquivado`, `emailStatus`), `src/lib/relatos/email.ts` (HTML escapado + texto; webhook dedicado → `EMAIL_WEBHOOK_URL` → Resend → `nao-configurado`).
- **Make:** cenário `LaudoRapido - Relatos e Feedback` (id 7442964, time 3493814) ativo: webhook → Gmail pela conexão **Suporte LaudoRápido** (`suporte.laudorapido@gmail.com`) → `RELATOS_EMAIL=macedoartur1250@gmail.com`. E-mail real de teste e de relato enviado pelo formulário chegaram no Gmail (conta MCP `pessoal`). `RELATOS_EMAIL` e `RELATOS_EMAIL_WEBHOOK_URL` estão no `.env.local` (não versionar).
- **Admin:** nova aba **Relatos** (filtros locais busca/categoria/status, cartões com descrição, autor, contato, página, user-agent, status do e-mail e erro; troca de status via server action), KPI **Relatos abertos**, categoria `relatos` nos eventos/gráficos/filtros de auditoria. Eventos `relato-recebido` / `relato-atualizado`.
- **MCP do site:** `mcp/laudo-admin/server.ts` (perfil admin, stdio, SDK oficial `@modelcontextprotocol/sdk` 1.32.2, spec 2025-11-25) com 10 tools: `laudo_resumo`, `laudo_eventos`, `laudo_atividade_suspeita`, `laudo_bloqueios`, `laudo_bloquear_ip`, `laudo_desbloquear_ip`, `laudo_relatos`, `laudo_atualizar_relato`, `laudo_usuarios`, `laudo_saude`. Lê `.env.local` sem sobrescrever env existente; nunca devolve secrets/senhas/OAuth; ações de escrita registram auditoria com autor `mcp:laudo-admin`.
- **OpenCode:** MCP `laudo-rapido` registrado em `~/.config/opencode/opencode.json` (backup `opencode.json.bak-laudo-mcp-20261214-184235`); o catálogo da sessão já mostra as 10 tools e elas foram usadas ao vivo (`laudo_saude`, `laudo_resumo`, `laudo_relatos`, `laudo_atualizar_relato`, `laudo_eventos`).
- **Validação:** relato de teste enviado pelo navegador (`[Teste] Canal de feedback funcionando`, tipo Melhoria) → tela de sucesso com protocolo → `relatos.json` com `emailStatus: enviado` → e-mail recebido no Gmail → `laudo_relatos` retornou o relato → `laudo_atualizar_relato` mudou para `arquivado` e gerou evento → SSR `/admin` mostrou título, status, "E-mail enviado" e formulário de atualização. `/feedback` sem sessão → 307 para `/login`. Testes novos: `relatos.test.ts`, `feedback-ui.test.tsx`, `mcp-admin.test.ts` (stdio real: lista as 10 tools, eventos, atividade suspeita, bloqueio permanente/desbloqueio, validação de IP inválido, status de relato) e `RelatosPanel` em `admin-performance.test.tsx`. Build de produção OK.
- **Pendências futuras:** relatos em banco (multi-instância) e anexos de imagem; nada commitado.

### Fechamento da validação (2026-12-14)
- Suíte completa: **80 arquivos / 427 testes passaram** (`npx vitest run --maxWorkers=4`); a rodada padrão com 80 workers paralelos estourou timeout em testes PGlite por disputa de CPU (não é regressão). Corrigido também o mock antigo de `tests/resumo-home.test.tsx` que quebrava com o fetch do `AdminEntryCard`.
- Build final (`build-admin29`) OK; servidor `http://localhost:3100` health 200 (PID 19580).
- Validação final via MCP no OpenCode: `laudo_saude` ok com `emailRelatosConfigurado: true` e `destinoRelatosConfigurado: true`; `laudo_relatos` retornou o relato de teste com `status: arquivado` e `emailStatus: enviado`.
- Aba de teste do navegador fechada; nada commitado.

## Abas da organização, planos e limpeza de placeholders — 2026-12-14

- **Abas da organização:** animação restaurada. O `@media (prefers-reduced-motion: reduce)` global estava desligando `.lr-tabs-indicator` e `.lr-reveal` mesmo com `data-motion='completo'`; removido. Adicionado `.org-conteudo-painel` (keyed por pathname) com `lr-security-page-in` igual às abas legais; `[data-motion='reduzido']` continua desligando. Validado no navegador com `prefersReduced=true` e `data-motion='completo'`: indicador com transição 0.3s, conteúdo com animação e navegação entre abas funcionando.
- **Planos:** `/planos` usa `usePlano()`: plano efetivo mostra "Seu plano atual" (Gratuito no preview); demais mostram "Solicitar este plano" → `/feedback` com categoria/assunto pré-preenchidos. Sem link para `/login`. Chaves i18n novas nos 5 idiomas; `FormularioFeedback` lê `categoria`/`assunto` da URL. Validado no navegador.
- **Placeholders/"backend pendente" (subagente explore mapeou tudo):**
  - Removidos `LaudosDesign`, `LaudosExtras`, `AccountSecurityExtra`, `AccountDeletionExtra`, `AlertasDemo`, `WorkspaceDesign`; removidas chaves i18n de demo e `navTrocaIndisponivel` (50 linhas).
  - Laudos: `/laudos`→`/visitas`, `/laudos/novo`→`/visitas/nova` (redirect); `/laudos/[id]` leitor real (novo GET `/api/v1/visitas/[id]`); `/laudos/[id]/compartilhar` permissões reais (membros + conceder/remover); `/laudos/anexos` upload real de fotos por laudo.
  - Modelos: `/modelos` lista real (GET `/api/v1/modelos`); `/modelos/novo` salva modelo e seções via POST real.
  - Compartilhados: nova API `GET /api/v1/compartilhados` + lista real recebidos/enviados.
  - Segurança: `/conta/seguranca`, `/email` e `/dispositivos` reais; novas rotas `/api/v1/conta/sessoes` (GET/DELETE) e `/api/v1/conta/sessoes/[id]` (DELETE); autenticador/recuperação mock redirecionam para a visão geral.
  - Exclusão: nova `GET /api/v1/conta/exportar` (JSON sem hashes); `GET/POST /api/v1/conta/exclusao` (valida senha/e-mail, bloqueia último proprietário com membros, cria protocolo/relato + e-mail, suspende acesso e apaga sessões); telas overview/revisão/confirmação reais.
  - Organização: promover a proprietário habilitado; suspender membro apaga sessões; `POST /api/v1/organizacoes/[id]/sair` e `DELETE /api/v1/organizacoes/[id]` reais com confirmação; Ajustes sem "Planejado/Indisponível"; Papéis com matriz real.
  - Textos: fallback do login admin sem secret atualizado; textos de privacidade (5 idiomas) e subtítulos de Minha conta atualizados.
- **Validação:** páginas reais abertas no navegador sem termos proibidos e APIs 200 (`/api/v1/compartilhados`, `/conta/sessoes`, `/conta/exclusao`, `/conta/exportar`, `/visitas`, `/modelos`); build `build-admin31` OK; servidor health 200. Testes novos: `paginas-reais.test.tsx`, `planos-cta.test.tsx`, `organizacao-acoes.test.ts` (PGlite), `conta-rotas.test.ts` (PGlite); removidos os 4 testes das prévias; `feedback-ui.test.tsx` e `rodape-legal.test.tsx` atualizados. Suíte completa anterior: 79/80 arquivos (429 testes), único erro era a asserção antiga de privacidade já corrigida.
- **Anotado para depois:** cadastro/registro inacessível e home page apresentativa antes da produção (pedido do usuário).

### Fechamento da rodada (abas, planos, placeholders) — 2026-12-14
- Suíte completa final: **80 arquivos / 429 testes passaram** (`npx vitest run --maxWorkers=4`, exit 0).
- Ajustes finais: confirmação de exclusão aceita `excluir` em qualquer caixa (normaliza para `EXCLUIR`); erros de upload de anexos não são mais apagados pelo recarregamento; botão em Modelos virou "Novo modelo".
- Sem ocorrências restantes de "backend pendente"/"teste local"/placeholders equivalentes em `src` (grep final vazio; `tsc` sem erros em `src`/`mcp`).

## Checklist de produção e OAuth de produção — 2026-12-14

### Descobertas
- Produção atual: `https://laudo-rapido.vercel.app` (projeto `laudo-rapido`, time Vercel `laudo-rapido`, conta `laudorapidosuporte-7472`, acessível pelo perfil Brave "Laudo Rápido" = `brave-this-computer-2`). O deploy de Production mais recente no GitHub é de **30/11** (SHA `97d1483`); depois disso só houve Preview. O site em produção ainda é a versão antiga (ex.: `/api/health` responde só `{"status":"ok"}`, não tem GitHub/feedback/admin novos).
- Repositório: branch `integration/doop-semi-main` em `4bda430`; `main` em `6222106`; **118 mudanças não commitadas** (61 M, 10 D, 47 ??). Nada do trabalho de 14/12 está no main/produção.
- Variáveis de Production no Vercel (nomes): `DATABASE_URL`, `SESSION_SECRET`, `EMAIL_PERMITIDO`, `EMAIL_WEBHOOK_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `R2_*`, integrações Supabase/Postgres, `POSTGRES_*`. Faltam `ADMIN_*`, `RELATOS_EMAIL`, `RELATOS_EMAIL_WEBHOOK_URL`, `CRON_SECRET`, `APP_URL` (opcional) e `ADMIN_BASE_URL=https://laudo-rapido.vercel.app`. (GITHUB_CLIENT_ID/SECRET foram adicionados nesta rodada.)
- Banco: migrações 0019–0022 não aplicadas no banco de preview local; produção precisa de todas as migrações (0019 planos/anúncios, 0020/0021 idempotência comentários, 0022 identidades OAuth).

### OAuth de produção (feito agora)
- Google Cloud, cliente "Laudo Rapido" (`344513...rjk2...`): adicionados `https://laudo-rapido.vercel.app/api/v1/admin/auth/google/callback`, `http://localhost:3100/api/v1/auth/google/callback` e `http://localhost:3000/api/v1/auth/google/callback` (produção normal já existia).
- GitHub OAuth App `4113686`: renomeado de "LaudoRápido Admin (local)" para "LaudoRápido", homepage `https://laudo-rapido.vercel.app`, adicionados callbacks `https://laudo-rapido.vercel.app/api/v1/auth/github/callback` e `https://laudo-rapido.vercel.app/api/v1/admin/auth/github/callback` mantendo os dois `localhost:3100`.
- Vercel Production: adicionados `GITHUB_CLIENT_ID` e `GITHUB_CLIENT_SECRET` (mesmo OAuth App, que agora atende local + produção).

### Bloqueadores antes de produção
1. **Store do admin/relatos em arquivo local** (`.data/admin/*.json`): na Vercel serverless o filesystem não persiste entre instâncias; precisa migrar eventos, bloqueios, revogados, tentativas e relatos para o banco (nova migração) ou storage externo.
2. **Migrações 0019–0022** (e a nova do store, se criada) aplicadas no banco de produção; 0019+ ausentes no preview local por ser DML-only.
3. **Env de produção:** `ADMIN_EMAILS`, `ADMIN_GITHUB_LOGINS`, `ADMIN_FATORES=google,github,senha`, `ADMIN_PASSWORD_HASH_B64` (gerar nova senha/hash para produção via `scripts/admin-senha.ps1`), `ADMIN_SESSION_SECRET`, `ADMIN_BASE_URL=https://laudo-rapido.vercel.app`, `RELATOS_EMAIL=macedoartur1250@gmail.com`, `RELATOS_EMAIL_WEBHOOK_URL` (webhook do cenário Make `LaudoRapido - Relatos e Feedback`), `CRON_SECRET` (rota `/api/cron/emails`), `APP_URL` (opcional). Não configurar `ADMIN_CARD_EMAILS` de preview em produção.
4. **Código/deploy:** commitar, revisar/mergear para `main` e publicar na Vercel (exige pedido explícito; ainda não feito).
5. **Home page apresentativa** (em produção nesta rodada via subagentes) e **cadastro/registro acessível** (pedido do usuário para depois).
6. **Legal:** `src/lib/legal/conteudo.ts` linha ~91 ainda diz "Não há hoje exportação ou exclusão self-service" — atualizar para refletir exportação/pedido de exclusão; linha ~148 "Não há cadastro aberto" depende da decisão de cadastro.
7. **Segurança/pentest:** rodada ofensiva local + relatórios do escopo original ainda não executada.

## Homepage apresentativa pública + revisões — 2026-12-14

- Implementada via subagente `general`: `/apresentacao` (`src/components/HomeApresentativa.tsx`, `src/app/(publico)/apresentacao/page.tsx`, `apresentacao.css`) e rewrite interno de `/` sem cookie `sessao` para `/apresentacao` em `src/middleware.ts`. Com sessão, `/` continua a home do app.
- Revisada por dois subagentes em paralelo (técnico/a11y e UX/conteúdo). Achados corrigidos:
  - `/documentos` adicionado a `ROTAS_PUBLICAS`; links legais da landing e do rodapé passam sem sessão. `/documentos` virou página server que lê cookie `sessao` e só mostra atalhos do app para quem está logado (`DocumentosLegais.tsx`); visitante vê apenas "Entrar".
  - Especificidade de `.lp-main .lp-cta-title` corrigida (título do CTA estava invisível no tema claro).
  - Planos derivados de `CATALOGO_PLANOS` + `ptBR` (fim da duplicação); grade 4 colunas só a partir de 1180px; selo "Destaque" com `--brand-strong` (contraste AA nas 8 paletas).
  - Copy ajustada: removidos "Mais escolhido", "por período", "Nada se perde", "canvas"; FAQ e privacidade em linguagem leiga; "Destaque" no lugar do selo anterior; contato rotulado.
  - Removida faixa de destaques redundante (e CSS `.lp-strip`); `role="list"` nas listas com `list-style:none`; foco visível ajustado em `.lp-nav-link` e FAQ; hover-lift removido de cartões não clicáveis; `lang="pt-BR"` no wrapper.
  - Card do login: removido link "Criar conta" → `/registro` (que redirecionava de volta para `/login` por ser rota protegida); agora orienta falar com o responsável e mantém "Usar código" → `/convite/codigo`.
  - Política de Privacidade atualizada: mídia em bucket privado do R2 (não mais "URL pública"), operadores incluem GitHub; vigência 14/12/2026.
  - Metadata da landing com `metadataBase`, canonical `/`, Open Graph.
  - Testes ampliados: paridade com catálogo, âncoras resolvendo ids, hierarquia de headings/landmarks, termos proibidos (`sso`/`api` etc.), allowlist exata de hrefs internos, `/documentos` público no middleware, limpeza de cookies admin (navegação/RSC vs prefetch/fetch/health), cabeçalho público de `/documentos`.
- Validação: `npm run build` final OK; suíte completa `81 arquivos / 444 testes` passou antes do split de `/documentos`; após o split, 6 arquivos relacionados (48 testes) passaram; `tsc` sem erros em `src/` e `mcp/`. Servidor local `next start` na porta 3100 (PID 15328) servindo `/` = homepage 200, `/documentos` 200, `/convite/codigo` 200, `/registro` 307→`/login`, `/admin` 404. Navegador validado em 360/768/1024/1180/1440px sem overflow horizontal, tema claro/escuro, planos 2×2→4 colunas a 1180px, CTA final visível no claro, console limpo em aba nova.
- Nada commitado/pushado/deployado.

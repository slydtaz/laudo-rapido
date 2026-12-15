# Estado atual — 2026-12-12 (checkpoint de contexto)

Este arquivo existe para não perder o estado quando o contexto compactar.

## Repositório
- Workspace: `C:\Users\MARY\Documents\GITHUB\laudo-rapido-pr40`
- Branch: `integration/doop-semi-main`
- Últimos commits: `4bda430` (fallback comentários), `b8bcd8c` (8 temas/PWA/fila), `f44128f` (marca vetorial/sidebar), `3718d26` (SaaS/anúncios).
- Preview: `http://localhost:3100`, login `preview@laudorapido.dev` / `LaudoPreview2026!`.
- Banco de preview: login DML-only; migrations 0019/0020/0021 **não aplicadas**. Não tentar DDL com esse login.

## Mudanças não commitadas nesta rodada
- `src/app/globals.css`: `[data-theme='escuro']` escopado para `:root`; preview com `data-preview-theme`; tints roxos da sidebar e sombras trocados por `color-mix()`; tokens `--deep-*`/`--on-deep` derivados da paleta clara.
- `src/app/(app)/configuracoes/page.tsx`: prévia usa `data-preview-theme`.
- `src/lib/config/preferencias.ts`: atualiza `meta[name="theme-color"]` com `--brand-deep`.
- `src/app/layout.tsx` + `public/manifest.webmanifest`: theme-color padrão neutro `#0D0814`.
- `src/components/AssinaturaCanvas.tsx`: fundo branco explícito no canvas (corrige traço invisível no tema escuro).
- `src/lib/comentarios/service.ts`: idempotência escopada por `visitaId`; fallback SQL bruto quando `client_id` não existe no preview.
- `migrations/0021_comentarios_idempotencia_por_visita.sql`: índice único `(empresa_id, visita_id, client_id)` e drop do índice antigo.
- `tests/comentarios.test.ts`: teste de mesmo `clientId` em laudos diferentes.
- `tests/migrar.test.ts`: lista inclui 0021.
- `docs/master-of-prompts/2026-12-12-prompt-original.md`, `-plano.md`, `-relatorio.md`.

## Bug do "roxo ao escolher claro/escuro" — CAUSA RAIZ ENCONTRADA

O bloco base do tema escuro usava o seletor global `[data-theme='escuro'] { ... }`, que casa com **qualquer elemento** que tenha esse atributo, não só `<html>`. O card de prévia em Configurações usa `data-theme={preferencias.tema}`; ao escolher "Escuro", o próprio card reaplicava **todos os tokens da paleta ametista** (incluindo `--brand: #A78BFA`) por cima da paleta real. Com "Do sistema" o atributo era `sistema` e nenhuma regra casava, então o card herdava a paleta correta — exatamente o sintoma relatado ("sistema normal, escuro/claro roxo").

Correções aplicadas em 2026-12-12:
- `[data-theme='escuro']` → `:root[data-theme='escuro']` em todas as regras (tokens, skeleton, mesh, topbar, sombras).
- Card de prévia passou a usar `data-preview-theme` (atributo próprio), com CSS `.settings-live-preview[data-preview-theme='claro'|'escuro']`.
- Tints roxos fixos da sidebar ativa/hover trocados por `color-mix()` com `var(--brand)`.
- Sombras com RGB roxo fixo trocadas por `color-mix()` com `var(--brand-deep)`.
- `theme-color` do navegador/PWA agora é atualizado por `aplicarPreferencias()` com `--brand-deep`; default e manifest neutralizados (`#0D0814`).
- Paletas claras não-ametista passam a derivar `--on-deep`, `--deep-muted` e `--deep-line` de `--brand-tint`.

## Pendente para o final (pedido de 2026-12-13)
- **Tamanho do texto não muda nada** ao trocar Normal/Grande/Extra. Investigar `--escala-texto`/`[data-texto]` no CSS e aplicar de verdade; usuário pediu para deixar para o fim.

## Rodapé, abas e tutorial (2026-12-13)
- Rodapé legal ganhou `.rodape-legal` com linha de 2px derivada de `--line-strong`/`--line`.
- `NavegacaoDocumentosLegais`: indicador animado mantido + navegação por setas/Home/End, `tabIndex` móvel e `aria-labelledby` no painel.
- `AbasAnimadas`: setas também movem foco nas abas de navegação; indicador agora anima largura/altura além do `transform`.
- `TutorialPrimeiroUso`: tour com recorte (spotlight), 5 passos no desktop e 3 no mobile, teclado (setas, Enter, Esc, Tab preso), pular, concluir e estado em `laudo-rapido:tutorial:v1`. Montado no `NavegacaoApp`; botão "Repetir tutorial" em Configurações dispara `laudo-rapido:tutorial:iniciar`.

Validação em 2026-12-13:
- Rodapé: `border-top` computado em `2px`.
- Abas legais: `ArrowRight` move foco e seleção para `legal-tab-termos`, indicador `data-active-index="1"`.
- Tutorial desktop: abre em “1 de 5”, “Pular” grava `{concluido:true,versao:1}`; em Configurações, “Repetir tutorial” reabre em “1 de 5”.
- Tutorial mobile (390×844): “1 de 3”, cartão dentro da viewport; “Próximo” leva a “2 de 3”.
- Gradiente `parado`: `.global-mesh` com `display:none` e `data-gradient="parado"`.
- Aviso de banco: fechar abre o alerta com “Ignorar”/“Cancelar tentativas”; ambos fecham o banner.
- Testes `i18n` + `preferencias`: 18/18 passaram; build de produção OK; servidor em `127.0.0.1:3100` (PID 25248).

## Gradiente parado e recuperação do banco (2026-12-13)
- `GRADIENTES` agora aceita `parado`; em Configurações há "Parado (sem animação)". O canvas `.global-mesh` para o RAF via observador de `data-gradient` e o `home-hero::before` perde a animação.
- `StatusBanco`: aviso de DB indisponível ganhou botão de fechar. Ao fechar, aparece um alerta explicando a tentativa automática a cada 30 s, sem recarregar. "Ignorar" mantém as tentativas em silêncio; "Cancelar tentativas" desliga o polling até recarregar.

## Contraste de textos (2026-12-13)

Brancos fixos eliminados de `globals.css` (12 ocorrências):
- `settings-preview-content > b` e `plans-ribbon`: `white` → `var(--on-brand)` (em temas escuros `--brand` é pastel; branco ficava ilegível).
- avatares `.app-org-avatar` e `.org-avatar`: `#fff` → `var(--on-brand)`.
- sidebar/mobile nav, profile avatar e `dev-steps strong`: `#FFFFFF` → `var(--on-deep)`.
- painel de autenticação: `#F4F5F8`/`#A0A5B3` → `var(--on-deep)`/`var(--deep-muted)`.

Revisão por subagente encontrou e já corrigimos:
- `.app-sidebar-label` era branco-rosa também no sheet "Mais" (fundo claro) → cor agora é `--muted` dentro de `.app-sheet`; na sidebar continua `--deep-muted`.
- `.app-org-menu` (popover claro dentro da sidebar escura) herdava `--on-deep` → agora `color: var(--fg)`.
- Paletas claras não-ametista agora declaram `--on-brand`/`--on-action` explicitamente (`#FFFFFF`).
- Eyebrow do preview usa `color-mix(var(--brand) 74%, var(--fg))` para reforçar contraste no claro (mínimo subiu para ~6:1).

Auditoria de contraste (canvas 1×1 resolvendo `oklab`/`color(srgb)`; fundo sólido mais próximo; ignora gradientes):
- Grafite escuro, Floresta escuro e Oliva escuro em `/configuracoes` e `/planos`: **0 achados**.
- Grafite claro em `/visitas`, `/visitas/nova`, `/laudos`, `/organizacao/pessoas`, `/organizacao/propostas`, `/organizacao/convites`, `/conta/seguranca`, `/compartilhados`, `/modelos`: **0 achados**.
- Rosé claro em `/visitas/nova`, `/organizacao/propostas`, `/conta/seguranca`: **0 achados**.
- Antes da correção: “Registrar nova visita” 1,40–1,48:1 e “Mais escolhido” 1,40–1,48:1 nos temas escuros.

## Bug reportado pelo usuário (diagnóstico anterior)
"Ao escolher a cor 'do sistema' em outros temas tudo fica normal, mas se escolher 'escuro' ou 'claro' vários elementos voltam para as cores roxas originais."

Validação da correção (2026-12-12, build novo em `http://localhost:3100`):
- Card de prévia em Configurações: Oceano+Escuro → `--brand` e botão/texto `#67E8F9`; Oceano+Claro → `#0E7490`; Sistema+OS escuro → `#67E8F9`. Antes, Escuro caía em `#A78BFA` (ametista).
- Varredura de cores ametista computadas em home (390px) com Floresta/Oceano/Oliva × Claro/Escuro/Sistema: **0 ocorrências** fora do swatch oficial da paleta Ametista.
- `meta[name="theme-color"]` segue a paleta: Floresta escuro → `#052E16`.
- Testes direcionados: `preferencias`, `comentarios` e `migrar` → 14/14 passaram.
- `next build` concluído; servidor reiniciado em `127.0.0.1:3100` (PID atual 5236).

## Auditorias recebidas (read-only)
- Backend: P0 limpeza global de rate-limit; P0 falta de throttle em PDF/comentários/sync/convites/organizações/anúncios; P1 cast `::text` na sessão; **P1 idempotência de comentário não escopada por visita** (corrigido no código); P1 erros 500 fora do contrato JSON; P2 transações em pastas/propostas.
- UI/UX: P0 canvas de assinatura invisível no dark (corrigido com fundo branco); P1 traduções hardcoded em organização/conta; P1 telas de segurança "prévia" com dados fictícios; P1 modal de exportação sem Esc/focus trap; P2 themeColor fixo, loops infinitos de CSS, loading inconsistente.
- Segurança: sem Critical/High confirmado; candidatos: RLS ausente, CSRF sem Origin, `x-forwarded-for`, CSP `unsafe-inline`, health público, demo OAuth, sessões não revogadas em troca de senha. Nenhum teste ofensivo executado (sem staging).

## Validações já obtidas
- Build de produção OK em ciclos anteriores; suíte completa 393/393 antes das últimas mudanças; 20 testes direcionados OK.
- Fila de comentários: offline pendente=1/fila=1 → online pendente=0/fila=0.
- 8 paletas e swatches duplos validados (1440, sem overflow).
- POST comentário com `clientId` no preview: 201 (fallback sem coluna).

## Cuidados
- Não rodar `next build` com o servidor de preview no ar (site fica sem CSS durante a troca do `.next`); parar, buildar, reiniciar.
- Não matar todos os processos node (MCPs do opencode). Matar apenas processos com `laudo-rapido-pr40` no command line.
- Não commitar/push sem pedido explícito do usuário nesta rodada.
- Não aplicar migrations no preview (DML-only).

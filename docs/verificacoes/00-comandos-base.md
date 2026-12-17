# Comandos-base e ambiente local

**Data:** 2026-12-17  
**Status:** parcialmente verificado (reverificar ao mexer em testes, build ou middleware)

## Ambiente local

- Repositório: `C:\Users\MARY\Documents\GITHUB\laudo-rapido-pr40`, branch `integration/doop-semi-main`.
- Dev local usado na revisão: `node node_modules\next\dist\bin\next dev -p 3017` (porta 3017; o `.env.local` aponta para o Supabase de preview e não deve ser usado para gravar dados).
- Playwright MCP: navegador headless isolado, usado para screenshots e medições em `http://localhost:3017`.
- Navegador real (extensão `browse`): Brave conectado; perfis do dono (artur / laudo rapido) disponíveis para a revisão dele.

## Evidências coletadas

- `npx vitest run` (suíte completa, 2026-12-17): **90 arquivos / 531 testes passaram; 5 arquivos falharam apenas por `HookTimeoutError` (30 s) em testes PGlite** sob contenção de 95 workers + dev server. Falhas de ambiente, não de asserção; reexecutar os arquivos isoladamente e a suíte com menos workers antes de considerar regressão.
- Testes direcionados da home (`tests/home-apresentativa.test.tsx`, `tests/home-mobile.test.ts`, `tests/ui-mobile-tablet.test.tsx`, `tests/icones-site.test.ts`): **4 arquivos / 26 testes passando**.
- `npx tsc --noEmit`: sem erros em `HomeApresentativa.tsx`/`apresentacao.css`; há erros de tipo pré-existentes em arquivos de teste (não relacionados à home).
- Varredura mobile (390px) das rotas públicas (`/apresentacao`, `/login`, `/registro`, `/esqueci-senha`, `/documentos` ×3, `/offline`, `/convite/codigo`, `/`): sem overflow horizontal, sem links/botões sem nome acessível, sem `<img>` sem `alt`; um único `h1` por página.

## Achados a investigar (suspeitos, ainda não corrigidos)

1. ~~**Contraste no painel de privacidade da home**~~ **Corrigido** em `docs/verificacoes/home-publica.md`:
   `.lp-main .lp-privacy-title { color: var(--on-deep) }` (≈9,9:1 claro / 13,7:1 escuro).
2. ~~**Aviso de Permissions-Policy**~~ **Corrigido** em `docs/verificacoes/console-e-csp.md`:
   `interest-cohort` não é mais reconhecida pelo Chromium e foi removida de `next.config.ts`.
3. ~~**Dev local**~~ **Corrigido** em `docs/verificacoes/console-e-csp.md`: erros de CSP `style-src`
   do Next DevTools (liberado só em `NODE_ENV=development`) e aviso de hidratação do `nonce`
   (`suppressHydrationWarning` nos dois `<script>` inline). Produção segue com CSP estrita.
4. **Animações infinitas na home**: 7 elementos com `animation-iteration-count: infinite` (aurora a/b, badge, mock, barra da fila, 2 etiquetas flutuantes) — candidato a remoção junto com o remake (WCAG 2.2.2 e custo de pintura).
5. ~~**Home secundária abaixo do hero em produção**~~ **Corrigido** em `docs/verificacoes/home-publica.md`:
   conteúdo era ocultado por `animation-timeline: view()` (`lp-rv`) até rolar; removido no remake.
6. ~~**Metadados fora do `<head>`**~~ **Mitigado para bots** em `docs/verificacoes/seo-metadados.md`:
   `htmlLimitedBots` estreito coloca `title`/`description`/`canonical` no `<head>` de Googlebot,
   HeadlessChrome, Bingbot, WhatsApp, Twitterbot e Facebook; Chrome comum segue com streaming
   (causa-raiz: layout dinâmico por nonce).

## Varredura Lighthouse das páginas públicas (2026-12-17, build de produção local)

| Rota | Acessibilidade | Boas práticas | SEO | Falhas |
|---|---|---|---|---|
| `/` e `/apresentacao` | 1,00 | 1,00 | 0,91 | `meta-description` (metadados em streaming para o UA do Lighthouse) |
| `/login` | 1,00 | 1,00 | 0,91 | `meta-description` |
| `/registro` | 1,00 | 1,00 | 0,91 | `meta-description` |
| `/esqueci-senha` | 1,00 | 1,00 | 0,91 | `meta-description` |
| `/documentos?doc=privacidade` | 1,00 | 1,00 | 0,91 | `meta-description` |
| `/offline` | 1,00 | 1,00 | 0,54 | `meta-description`, `is-crawlable` (esperado: `robots.ts` desautoriza `/offline`) |
| `/convite/codigo` | 1,00 | 1,00 | 0,54 | `meta-description`, `is-crawlable` (esperado: `robots.ts` desautoriza `/convite/`) |

- Performance local (mobile simulado, máquina sob carga): 0,69–0,73 em todas as rotas — não investigado.
- Candidatas para a próxima rodada (não implementadas): descrições/metadados próprios nas páginas
  públicas secundárias; investigar TBT/main-thread; revisar por que o Lighthouse mede SEO 0,91
  quando o UA de rede é Chrome comum.

## Observações

- `docs/security/2026-12-16-local-web-attack.md` está não rastreado no git (outra sessão); não commitar nem apagar.
- `.agent-council/` e `graphify-out/` ficam fora do git.

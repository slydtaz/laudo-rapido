# Black-box local + ferramentas externas — LaudoRápido

Data: 2026-12-15  
Escopo: build de produção local (`http://127.0.0.1:3200`) com banco Postgres isolado (PGlite via socket TCP local), dados de teste descartáveis em duas organizações; ferramentas externas executadas somente contra o servidor local. Nenhum teste foi executado contra produção nem contra dados reais.

## Resultado executivo

- **Black-box HTTP próprio:** **91/91 verificações passaram**, sem falhas no código da aplicação.
- **ZAP 2.17.1 (spider + active scan):** 24 alertas finais, sendo 22 Médio de CSP (`unsafe-inline`) já conhecidos/aceitos, 2 Informativos sem impacto e **0 achados Altos/Críticos**. O alerta Baixo de `X-Powered-By` (11 ocorrências) foi corrigido e desapareceu no re-scan.
- **Semgrep 1.185.0 (`p/default`):** 4 achados iniciais no escape manual de HTML em `src/lib/relatos/email.ts`; corrigidos com mapa de substituição em regex; re-scan **0 achados**.
- **Gitleaks 8.30.1:** 0 achados em `src/`, `scripts/`, `migrations/` e `public/`; achados no histórico/dir raiz são falsos positivos (segredos dummy em testes, nome de migração em doc e chave pública embutida em HTML salvo do Google).
- **Trivy 0.76.2:** nenhuma vulnerabilidade, segredo ou misconfiguração reportada no lockfile.
- **pnpm audit --prod:** nenhuma vulnerabilidade conhecida em dependências de produção.
- **ffuf 2.3.0:** 45 caminhos testados; 27 respostas esperadas (páginas públicas 200, rotas privadas 307→/login, APIs 401); `/.env`, `/.git`, `/phpmyadmin`, `/admin`, backups e dumps 404.
- **Nuclei v3.11.1:** 1.554 templates carregados em rodada inicial e 834 na rodada final; 0 matches. Em execuções multi-template alguns templates marcaram o host local como não responsivo por erro de resolução (`no address found for host`) no Windows; um teste unitário de template (`tech-detect`) enviou a requisição HTTP normalmente. Achado operacional da ferramenta, não da aplicação.

## Black-box HTTP (91 verificações)

Arquivo de execução: `blackbox-test.mjs` (harness temporário local, executado contra `next start` de produção com PGlite em porta TCP dedicada e `DATABASE_POOL_MAX=1`).

Cobertura:
1. Home, `/apresentacao`, `/registro`, `/documentos`, `/manutencao`; novo aviso de planos na home (`Apenas o plano Gratuito está disponível por enquanto...`) e ausência de "Valores de referência".
2. Cabeçalhos CSP, `nosniff`, `X-Frame-Options`, HSTS e ausência de `X-Powered-By` após correção.
3. Rotas protegidas sem sessão: `/visitas`, `/modelos`, `/planos`, `/configuracoes`, `/conta`, `/feedback` → 307→`/login`; APIs → 401 JSON; `/admin` → 404; sondas `/.env`, `/.git/config`, `/phpmyadmin`, `/api/v1/secrets` → 404.
4. Link público `/o/<token>` sem cookie abre o laudo com PDF incorporado; token inválido não vaza laudo de outro tenant.
5. Login: senha errada 401 sem cookie; campos forjados 400; SQLi no e-mail 400; normalização de e-mail; cookie `HttpOnly; SameSite=Lax; Path=/; Secure`; cookie forjado/apagado 401.
6. IDOR/BOLA: A não lê, não baixa PDF e não edita laudo de B (404); B continua vendo seu laudo; leitor não lista laudos alheios, não cria modelo/laudo (403).
7. CSRF: Origin externa, `Origin: null` e `sec-fetch-site: cross-site` → 403; mesma origem funciona.
8. Modelos: cria modelo técnico com campos extras, descarta chaves forjadas, lista biblioteca pronta, edita (PATCH), B não edita (404), leitor não edita (403), gera link `/m/<token>` público sem cookie, importa cópia para B (201), importar o próprio link 409, leitor 403, revoga link (200) e importação passa a 404, exclui modelo (200) e laudo preserva snapshot dos campos extras.
9. Validação cruzada: B não usa modelo de A em laudo (404); PDF do laudo com campos extras é gerado (200).
10. Uploads: HTML/SVG rejeitados 400; upload em laudo de outro tenant 404; JSON malformado 400; UUID inválido de laudo 404 sem 500.
11. XSS armazenado em nome de modelo: `/m/<token>` escapa `<img ...>` como `&lt;img`.
12. Cadastro público sem cookie 201, sem sessão; conta nova não loga antes de verificar e-mail (401); duplicado 400; senha fraca 400.
13. Rate limit de login bloqueia a 10ª tentativa com 429 (mesma conta/IP); `?next=https://malicioso.example` é ignorado com sessão.
14. Logout invalida o cookie antigo (401).
15. Admin: usuário comum recebe 404 em `/admin` e 401 em `/api/v1/admin/eventos`; `/admin/login` sem token de entrada 404.
16. `/api/cron/migracoes` sem auth/segredo errado 401.

## Ferramentas externas — detalhes

### ZAP 2.17.1 (Core + add-ons)
- Spider (100%) + Active Scan na página inicial (100%).
- Antes da correção: 35 alertas — 11 Low `X-Powered-By`, 22 Medium CSP (`script-src`/`style-src` `unsafe-inline`), 1 Info `Content-Type` em redirect 307 `/planos`, 1 Info `User Controllable HTML Element Attribute` em `/login?next=`.
- Depois da correção (`poweredByHeader: false`): **24 alertas**, sem `X-Powered-By`, sem Altos/Críticos.
- CSP `unsafe-inline`: na rodada seguinte foi substituída por nonce por requisição no middleware (`script-src 'self' 'nonce-…' 'strict-dynamic'`, sem `unsafe-inline`; `style-src 'self'` + `style-src-attr 'unsafe-inline'` para atributos `style` do React). O nonce do cabeçalho foi conferido contra os 40 scripts inline do HTML renderizado localmente; o build passou a renderizar as páginas dinamicamente. O re-scan ZAP não foi repetido após essa mudança (ferramentas temporárias já removidas).
- `/login?next=`: o valor é sanitizado por `destinoSeguro` e aparece apenas escapado no payload RSC (`\u003cscript\u003e`), sem execução; teste com `next="><script>alert(1)</script>"` confirmou JSON escapado, não HTML ativo.
- `Content-Type` ausente em `/planos`: resposta 307 do middleware sem corpo; informativo.

### Semgrep
- Regra `javascript.audit.detect-replaceall-sanitization.detect-replaceall-sanitization` em `src/lib/relatos/email.ts` (4 ocorrências).
- Corrigido `escaparHtml` para `replace(/[&<>"']/g, mapa)` e quebra de linha para `/\r?\n/g`; re-scan `p/default` = **0 achados**.

### Gitleaks
- `gitleaks git .` encontrou 5 itens no histórico: `tests/seguranca-ofensiva.test.ts` (segredo dummy de teste), `tests/conta.test.ts` (token dummy), `docs/architect/2026-12-15-producao.md` (nome de migração), `docs/compliance/contratos/google-*.html` (chave pública de API do Google embutida na página salva do próprio Google). Nenhum segredo real da aplicação.
- `gitleaks dir src/scripts/migrations/public`: **0 achados** em cada diretório.
- `.env.local` e `.next/` não estão versionados (ignorados pelo `.gitignore`); o scan de diretório na raiz os encontra apenas como artefatos locais.

### Trivy / auditoria de dependências
- `trivy fs --scanners vuln,secret,misconfig` no lockfile: sem vulnerabilidades, segredos ou misconfigurações reportadas.
- `pnpm audit --prod`: nenhuma vulnerabilidade conhecida em produção.

### ffuf
- Wordlist de 45 caminhos (páginas, APIs, `.env`, `.git`, painéis, backups, dumps).
- Achados: somente rotas esperadas; nenhum painel, backup ou segredo exposto.

### Nuclei
- 1.554 templates carregados (misconfiguration/exposures/exposed-panels/technologies/default-logins); 0 matches.
- Limitação do binário/Windows: alguns templates multi-host fizeram o alvo ser marcado como não responsivo (`no address found for host`), embora o template individual `tech-detect` tenha enviado a requisição corretamente e retornado 0 matches. Rodar novamente em Linux/CI para evidência sem o aviso do resolvedor.

## Correções aplicadas nesta rodada (ainda não deployadas)

- `next.config.ts`: `poweredByHeader: false` (remove `X-Powered-By`).
- `src/lib/relatos/email.ts`: escape HTML por regex/mapa (elimina achados Semgrep; saída idêntica).
- Homepage e `planosAviso` (5 idiomas): texto "Apenas o plano Gratuito está disponível por enquanto. Estamos trabalhando nos planos pagos — volte em breve.".
- Otimizações de performance:
  - Dicionários i18n separados por idioma; `en/es/fr/de` carregados sob demanda (`src/lib/i18n/textos/*`). First Load JS: `/login` 146→123 kB, `/configuracoes` 171→148 kB, `/visitas/nova` 181→158 kB, `/organizacao/configuracoes` 147→124 kB (~23 kB por rota).
  - `StatusBanco`: import dinâmico de Dexie/fila offline e sem polling em rotas públicas.
  - `AmbientEffects`: não anima canvas coberto pela vitrine pública; 30 fps em vez de 40.
  - `DATABASE_POOL_MAX` configurável (padrão 10) e migração `0026_indices_performance.sql` com índices para fotos, visitas, modelos, sessões e tokens.
- **Não houve deploy**; produção permanece em `b66d451`. A migração 0026 ainda não foi aplicada em produção.
- Suíte completa: **85 arquivos / 479 testes passaram**; build e `tsc` limpos.

## Atualização da rodada seguinte (ainda sem deploy)

- CSP com nonce por requisição no middleware e nonce aplicado ao script inline do layout raiz; `next.config.ts` deixou de enviar CSP fixa para não duplicar políticas.
- Limites do plano Gratuito (2 laudos/dia por organização no fuso de Brasília, lock por transação, cota também no lote offline e reenvio idempotente fora da cota) e bloqueio de modelos personalizados no Gratuito (API e UI), com modelos prontos via `pronto:<id>`.
- Diálogo acessível de bloqueio de adblock no plano Gratuito (`src/components/BloqueioAdblock.tsx`), com verificação novamente e rota para `/planos`; não aparece em planos pagos nem em `/planos`.
- Homepage redesenhada, planos pagos com selo "Valor de referência · indisponível hoje" e sem CTA de cadastro; textos de planos/limites atualizados nos 5 idiomas; textos legais revisados com base nas análises em `docs/legal/`.
- E-mail de relato com seção humana + bloco `AGENT_FEEDBACK_V1` (JSON) e webhook recebendo `agente`/`corpoAgente`.
- Relatórios desta rodada em `docs/security/2026-12-15-blackbox-local.md`, `docs/operacao-producao.md` e `docs/cloudflare-agentes-email-feedback.md`.
- Validação final local: **88 arquivos / 502 testes passando**; `npm run build` OK; `tsc` sem erros em `src/`/`mcp/`; smoke local de CSP em `/apresentacao`, `/login` e `/registro` confirmou nonce do header igual ao do HTML, 0 scripts sem nonce, ausência de `unsafe-inline` em `script-src`, `style-src 'self'` + `style-src-attr 'unsafe-inline'` e `/ads.txt` 200.

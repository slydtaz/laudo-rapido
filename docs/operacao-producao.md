# Operação e segurança de produção — LaudoRápido

Guia operacional para manter o site no ar com segurança. Não contém segredos.

## Visão geral

- **Aplicação:** Next.js 15 na Vercel, projeto `laudo-rapido`, produção em `https://laudo-rapido.vercel.app`.
- **Banco:** Postgres gerenciado (Supabase) configurado nas variáveis `DATABASE_URL` / `POSTGRES_*` da Vercel.
- **Mídia:** Cloudflare R2 em bucket privado; o servidor entrega fotos/assinaturas autenticado.
- **E-mails:** webhooks Make (`EMAIL_WEBHOOK_URL` para autenticação; `RELATOS_EMAIL_WEBHOOK_URL` para relatos/feedback). Cada relato é enviado em duas partes: texto humano e bloco estruturado `AGENT_FEEDBACK_V1` (`agente`/`corpoAgente`), pronto para triagem por agente.
- **Pagamentos:** gateway Asaas preparado atrás de `BILLING_ATIVO`; rotas `/api/v1/planos/checkout`, `/api/v1/planos/cancelar` e webhook `/api/webhooks/asaas`. Detalhes em `docs/billing-asaas.md`.
- **OAuth:** Google e GitHub (login de usuários) e OAuth do admin; callbacks de produção cadastrados nos respectivos consoles.
- **Painel admin:** `/admin` com 3 fatores (`ADMIN_FATORES=google,github,senha`), entrada por link assinado e bloqueio por IP. Sem sessão admin, `/admin` e `/api/v1/admin/*` respondem 404/401.
- **PWA:** instalável pelo navegador; não há publicação em Play Store (decisão do dono).

## Rotina segura de atualização

1. Rodar a suíte completa: `npx vitest run --maxWorkers=4`.
2. Rodar `npx tsc --noEmit --pretty false` e confirmar que não há erros em `src/`/`mcp/`.
3. Rodar `npm run build` **com o servidor local da porta 3100 parado**.
4. Commitar e enviar para `main`; a Vercel gera o deploy de Production.
5. Aplicar migrações pendentes pela rota protegida:

   ```sh
   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://laudo-rapido.vercel.app/api/cron/migracoes
   ```

   A rota usa `POSTGRES_URL_NON_POOLING`/`MIGRATION_DATABASE_URL`/`DATABASE_URL`, exige `CRON_SECRET` (comparação timing-safe) e falha fechado sem segredo.
6. Smoke pós-deploy: `/` (home pública), `/registro`, `/documentos?doc=privacidade`, `/api/health` com `db: up`, `/planos` 307→`/login`, `/admin` 404 sem sessão, `/ads.txt` com a linha do AdSense, `X-Powered-By` ausente e `Content-Security-Policy` com nonce por requisição (`script-src 'self' 'nonce-…' 'strict-dynamic'`; `style-src 'self'`; `style-src-attr 'unsafe-inline'`).
7. Em caso de falha: `vercel rollback` ou rollback pela aba Deployments da Vercel; se a falha envolver migração incompatível, colocar em manutenção antes de restaurar backup.

## Modo manutenção

- Ativar: definir `MANUTENCAO_ATIVA=1` em Production na Vercel e fazer novo deploy/redeploy. Páginas passam a redirecionar (307) para `/manutencao`; APIs respondem `503` JSON. Ficam isentos `/api/health`, `/api/cron/*`, `/admin*` e `/api/v1/admin/*`.
- Desativar: remover a variável (ou definir `0`) e fazer novo deploy/redeploy.
- Como o middleware lê a variável no bundle Edge, a mudança só vale no deploy seguinte. Usar manutenção antes de migrações destrutivas ou troca de infraestrutura.

## Backup e restauração

- **Banco:** habilitar/verificar backups automáticos e Point-in-Time Recovery no Supabase (Plano pago ou rotina própria). Fazer `pg_dump` periódico usando a conexão direta (`POSTGRES_URL_NON_POOLING`) guardada em cofre de senhas, nunca no repositório. Testar restauração em projeto/banco separado pelo menos a cada trimestre.
- **R2:** manter versionamento/lifecycle no bucket privado; não tornar o bucket público. Mídias antigas com URL pública legada devem ser migradas antes de desativar domínios públicos.
- **Restauração:** ativar manutenção → restaurar banco/mídia → conferir `migracoes_aplicadas` e `/api/health` → validar login, laudo, PDF e link `/o/:token` → desativar manutenção.
- **Código/configuração:** o repositório Git é a fonte do código; as variáveis de Production ficam na Vercel (não versionar `.env.local`).

## Monitoramento e auditoria

- `/api/health` monitora o banco (`db: up/down`).
- Logs de runtime/erros da Vercel e o painel `/admin` (eventos de segurança, bloqueios de IP, relatos de feedback).
- Logs dos cenários Make e da caixa de entrada de suporte para e-mails transacionais/relatos.
- GitHub: Dependabot e alertas de segurança no repositório (`slydtaz/laudo-rapido`).
- Rodar periodicamente `pnpm audit --prod`, `gitleaks dir src scripts migrations public --redact` e Semgrep `p/default`.
- O relatório de pentest/black-box local de 2026-12-15 está em `docs/security/2026-12-15-blackbox-local.md`.
- Análises jurídicas técnicas (não substituem advogado): `docs/legal/2026-12-15-analise-lgpd-privacidade.md` e `docs/legal/2026-12-15-analise-consumidor-planos-anuncios.md`.
- Guia de agentes Cloudflare para feedback: `docs/cloudflare-agentes-email-feedback.md`.

## Segredos e rotação

- Segredos vivem apenas nas variáveis de Production da Vercel e no `.env.local` local (ignorado pelo Git). Nunca colar valores em chat, issues, logs ou commits.
- `CRON_SECRET`: protege `/api/cron/emails` e `/api/cron/migracoes`; rotacionar gera novo valor na Vercel e exige novo deploy para valer. O cron da Vercel usa a variável do próprio ambiente.
- `ADMIN_SESSION_SECRET`: assina cookies do admin; rotacionar invalida sessões admin ativas.
- `SESSION_SECRET`/`CODE_SECRET`: usados em HMAC de rate limit/códigos; mudar `CODE_SECRET` invalida códigos pendentes.
- Clientes OAuth Google/GitHub: em caso de vazamento, rotacionar segredo no console e atualizar `*_CLIENT_SECRET` na Vercel.
- Se houver suspeita de vazamento de senha do admin: gerar novo hash Argon2 (`scripts/admin-senha.ps1`), atualizar `ADMIN_PASSWORD_HASH_B64` na Vercel e republicar.

## Resposta a incidentes (resumo)

1. Bloquear IP ofensor no painel admin (`/admin` → Tráfego e IPs) e revogar sessões admin suspeitas (logout/lock).
2. Se necessário, ativar manutenção para conter o serviço.
3. Rotacionar segredos afetados; revogar sessões de usuários (dispositivos em Minha conta ou suspensão de membro).
4. Preservar evidências (logs/eventos admin) sem expor dados pessoais de terceiros.
5. Comunicar titulares e ANPD quando aplicável, seguindo `docs/compliance/04-plano-incidente.md` e o canal público de contato.

## Regras de plano vigentes nesta versão

- **Gratuito:** até 2 laudos criados por organização por dia (fuso de Brasília, UTC-3), somente modelos prontos e anúncios próprios. O limite é aplicado no servidor em `criarVisita` e no lote offline (`sincronizarLote`), com lock da organização para evitar corrida; reenvios idempotentes não consomem cota. Laudos, PDFs e links `/o/:token` já criados continuam acessíveis.
- **Modelos personalizados:** criar, editar, excluir, compartilhar e importar modelos exige plano pago (`modelosPersonalizados`); no Gratuito a API retorna apenas os modelos prontos e os modelos da organização ficam bloqueados. O construtor `/modelos/novo` e a edição mostram aviso de bloqueio.
- **Planos pagos:** ainda em desenvolvimento, sem checkout nem cobrança; a tela `/planos` informa os limites do Gratuito e o status.
- **Anúncios e adblock (estado atual):** os anúncios próprios e o diálogo de bloqueio por adblock foram desativados enquanto os planos pagos não estão disponíveis. `AnuncioPlanoGratuito` e `BloqueioAdblock` continuam no código, mas não são montados no app; o componente de anúncio também não tem mais fallback promocional de planos (só exibiria anúncio ativo cadastrado no banco). O `ads.txt` do AdSense continua publicado, sem script do Google carregado.
- **Planos pagos (Asaas):** integração pronta e desligada por padrão. Ver `docs/billing-asaas.md`; só ativar com `BILLING_ATIVO=1` + chaves do Asaas + migração `0027_billing_asaas.sql` + webhook configurado + textos legais atualizados.
- **SEO/Google:** `/robots.txt` e `/sitemap.xml` são gerados por `src/app/robots.ts` e `src/app/sitemap.ts`; a homepage tem JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`) e os documentos legais agora são renderizados no servidor conforme `?doc=`, com canonical próprio. Propriedade do Google Search Console `https://laudo-rapido.vercel.app/` verificada como `siteOwner`.

## CSP e renderização

- A `Content-Security-Policy` é gerada no middleware por requisição: `script-src 'self' 'nonce-…' 'strict-dynamic'` (sem `unsafe-inline`), `style-src 'self'` e `style-src-attr 'unsafe-inline'` (atributos `style` do React), `connect-src 'self'` e R2, `frame-src 'self' data: blob:`, `upgrade-insecure-requests`. Em desenvolvimento são liberados `unsafe-eval` e `ws:` para o HMR.
- O nonce é repassado ao layout raiz via cabeçalho `x-nonce`; o Next injeta o mesmo nonce nos scripts inline e o script de preferências usa `nonce`. Testes em `tests/security-headers.test.ts` e `tests/seguranca-ofensiva.test.ts` cobrem a política.
- Como nonce exige renderização dinâmica, as páginas passam a ser `ƒ (Dynamic)` no build; o ganho de segurança foi priorizado sobre a geração estática. Os bundles client-side continuam os mesmos (First Load JS shared 103 kB).
- Próxima evolução possível: migrar os ~58 atributos `style` inline para classes utilitárias (permitindo remover `style-src-attr 'unsafe-inline'`). O nonce não se aplica a atributos `style`, por isso `style-src-attr` permanece necessário nesta versão.

## Riscos residuais e pendências conhecidas

- Revisão jurídica formal dos textos legais por advogado é recomendada antes de escala; os textos descrevem o funcionamento real do serviço, incluindo planos, limites, modelos de saúde e o diálogo de adblock. A análise técnica recomenda atenção especial ao bloqueio por adblock (CDC art. 39, I) e à ativação futura do script do AdSense (consentimento prévio).
- O `ads.txt` do AdSense publicado é `public/ads.txt` com o publisher `pub-1903855512494155`; o script do Google ainda não está carregado no app. Se e quando for ativado, atualizar a Política de Cookies/Privacidade e implementar opt-in com rejeição antes de carregar o script.
- Entrega de e-mails depende dos cenários Make/Gmail; validar periodicamente e monitorar falhas (`/admin` e caixa de suporte).
- Nuclei no Windows local teve aviso de resolvedor em templates multi-host; repetir em Linux/CI quando disponível. O black-box HTTP próprio e ZAP/Semgrep/Gitleaks/Trivy/ffuf foram concluídos.
- Dossiê em `docs/compliance/` está defasado em relação ao código (mídia privada, modelos de saúde, novos cookies admin etc.); as análises jurídicas em `docs/legal/` apontam os ajustes. Revisar antes de auditoria externa.

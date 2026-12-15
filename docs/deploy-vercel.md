# Checklist de deploy na Vercel — LaudoRápido

Domínio de produção: `https://laudo-rapido.vercel.app`.
Callback Google (exato): `https://laudo-rapido.vercel.app/api/v1/auth/google/callback`.

Este arquivo é um checklist para execução futura. Nenhum passo de publicação foi executado nesta task.
O projeto `slydtx/laudo-rapido` e o `vercel link` desta worktree já existiam antes da Task 11, e
`GOOGLE_REDIRECT_URI` e `EMAIL_PERMITIDO` já estavam configurados em Production. Não houve
configuração das demais variáveis, migração em produção nem deploy. O dono conclui os valores no
painel da Vercel; nenhum segredo é registrado neste arquivo.
`vercel.json` já fixa `framework: nextjs` e `regions: ["gru1"]`.

## Variáveis de ambiente (nomes exatos)

| Nome | Observação |
| --- | --- |
| `DATABASE_URL` | valor fornecido pelo dono |
| `SESSION_SECRET` | valor fornecido pelo dono |
| `GOOGLE_CLIENT_ID` | valor fornecido pelo dono |
| `GOOGLE_CLIENT_SECRET` | valor fornecido pelo dono |
| `GOOGLE_REDIRECT_URI` | `https://laudo-rapido.vercel.app/api/v1/auth/google/callback` |
| `EMAIL_WEBHOOK_URL` | valor fornecido pelo dono |
| `RELATOS_EMAIL` | e-mail que recebe os relatos/feedback (ex.: `macedoartur1250@gmail.com`) |
| `RELATOS_EMAIL_WEBHOOK_URL` | webhook (Make/n8n) que envia os relatos por e-mail |
| `EMAIL_PERMITIDO` | `macedoartur1250@gmail.com` |
| `R2_ACCOUNT_ID` | valor fornecido pelo dono |
| `R2_ACCESS_KEY_ID` | valor fornecido pelo dono |
| `R2_SECRET_ACCESS_KEY` | valor fornecido pelo dono |
| `R2_BUCKET` | valor fornecido pelo dono |
| `R2_ENDPOINT` | valor fornecido pelo dono |
| `R2_PUBLIC_BASE` | Opcional para migrar referências antigas em URL; novas mídias usam chaves privadas. |
| `R2_REGION` | valor fornecido pelo dono |
| `R2_FORCE_PATH_STYLE` | valor fornecido pelo dono |

A URI de redirecionamento acima também precisa ser cadastrada no Google Cloud Console pelo dono (não feito aqui).
Produção não usa `localhost`: a aplicação falha fechado sem `GOOGLE_REDIRECT_URI`.

## Armazenamento privado de mídia

Novas fotos e assinaturas são gravadas como chaves de objeto, sem URLs públicas no banco. As rotas de PDF leem a mídia do R2 no servidor e incorporam os bytes ao PDF. `R2_PUBLIC_BASE` só é necessária enquanto existirem registros antigos que guardem URLs; ela deve corresponder exatamente ao domínio antigo usado para essas URLs. Depois de publicar a aplicação atualizada e confirmar que os laudos antigos continuam abrindo, desative o domínio público `r2.dev` do bucket e qualquer domínio customizado público no Cloudflare Dashboard. A API da Cloudflare precisa ter R2 habilitado para verificar ou alterar esses controles.

## Passos (somente após confirmação explícita do dono)

1. No terminal do dono, na pasta da worktree: `vercel login`.
2. Ligar a pasta ao projeto: `vercel link` (nesta worktree já está feito; execute apenas em outra pasta).
3. Aplicar a migração localmente, antes do deploy, com o banco já configurado:

   ```sh
   corepack pnpm tsx -e "process.loadEnvFile('.env.local'); void import('./scripts/migrar.ts')"
   ```

4. Publicar: `vercel --prod`.
5. Verificar com `curl` (substituir apenas se o dono usar outro domínio):

   ```sh
   curl.exe -o NUL -w '%{http_code}\n' https://laudo-rapido.vercel.app/privacidade
   curl.exe -o NUL -w '%{http_code}\n' https://laudo-rapido.vercel.app/termos
   curl.exe -o NUL -w '%{http_code}\n' https://laudo-rapido.vercel.app/cookies
   curl.exe -o NUL -w '%{http_code}\n' https://laudo-rapido.vercel.app/api/health
   curl.exe -o NUL -w '%{http_code}\n' https://laudo-rapido.vercel.app/planos
   curl.exe -s https://laudo-rapido.vercel.app/login
   ```

   Esperado: `200` para `/privacidade`, `/termos`, `/cookies` e `/api/health`;
   `307` para `/planos` sem cookie; o HTML de `/login` deve conter `/privacidade`, `/termos`,
   `/cookies` e o rótulo `Entrar`. O bloqueio de outro e-mail já é verificado por
   `tests/acesso-apis.test.ts` e `tests/google-rota.test.ts`, sem login real.

6. Se algo falhar: `vercel rollback`.

## Execução em 2026-11-21

Deploy de produção executado com confirmação do dono. Deployment
`dpl_5xqrNaZFMwHU2DGbGWvQy6rnsj9D`, alias `https://laudo-rapido.vercel.app`.
As 15 variáveis estavam presentes em Production. As migrações `0004` e `0005`
foram aplicadas e registradas em `migracoes_aplicadas`. Suíte 47 arquivos /
227 testes PASS; build 38/38 páginas.

Smoke em produção: `/privacidade`, `/termos`, `/cookies`, `/api/health` e
`/login` → 200; `/planos` sem sessão → 307; APIs autenticadas `/api/v1/visitas`
e `/api/v1/configuracao` sem sessão → 403; `/api/v1/auth/google` → 307 para
`accounts.google.com`. HTML de `/login` contém os três links legais e `Entrar`.

Nenhuma cobrança, checkout ou webhook de pagamento está implementado nesta versão.

## Modo manutenção (atualizações sem quebrar o site)

A tela `/manutencao` e o bloqueio global estão implementados no middleware.

1. Antes de atualizar banco/código, defina `MANUTENCAO_ATIVA=1` em Production na Vercel (ou no `.env.local` local) e faça um deploy/redeploy. O middleware redireciona (`307`) as páginas para `/manutencao` e responde `503` JSON para APIs; `/api/health`, `/api/cron/*`, `/admin` e `/api/v1/admin/*` continuam acessíveis.
2. Publique a nova versão e aplique as migrações necessárias.
3. Verifique `/api/health` e as rotas principais.
4. Remova `MANUTENCAO_ATIVA` (ou defina `0`) e faça novo deploy/redeploy. Como o middleware lê a variável no bundle Edge, a mudança vale a partir do novo deploy.

## Migrações em produção

A rota `POST`/`GET /api/cron/migracoes` aplica as migrações pendentes (`migrations/*.sql`) usando `POSTGRES_URL_NON_POOLING` (ou `MIGRATION_DATABASE_URL`/`DATABASE_URL`). Exige `Authorization: Bearer $CRON_SECRET`; sem `CRON_SECRET` falha fechado. Exemplo:

```sh
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://laudo-rapido.vercel.app/api/cron/migracoes
```

## Cadastro público

`/registro` e `POST /api/v1/auth/registro` são públicos (com verificação de e-mail e rate limit por IP/conta). Login com Google e GitHub também cria conta nova automaticamente. `EMAIL_PERMITIDO` deixou de bloquear usuários comuns; permanece apenas para o dono legado sem vínculo de organização.


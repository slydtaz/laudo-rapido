# GitHub OAuth do admin — o que falta (deixado para depois)

Implementado em 2026-12-14:

- Início: `GET /api/v1/admin/auth/github`
- Callback: `GET /api/v1/admin/auth/github/callback`
- Helpers: `src/lib/admin/github.ts`, `config.ts`, `token.ts`, `ip.ts`, `sessao.ts`
- Página mínima: `/admin/login` e `/admin` (sessão ativa/stub)
- Sem `GITHUB_CLIENT_ID`/`SECRET`, a rota responde **503** e não inicia fluxo.
- `admin_oauth_github` é um cookie assinado (HMAC), HttpOnly, SameSite=Lax, 10 min.
- O `state` é comparado no callback; o IP é guardado como HMAC, nunca em texto.
- Allowlist: `ADMIN_GITHUB_LOGINS=slydtaz`.
- Escopo: `read:user user:email`; e-mail primário verificado é lido, mas o fator é o login.
- Nenhum token ou código é logado.

## Criar o app GitHub (quando quiser ativar)

1. GitHub → Settings → Developer settings → OAuth Apps → **New OAuth App**.
2. Homepage URL: `http://localhost:3100`
3. Authorization callback URL:
   `http://localhost:3100/api/v1/admin/auth/github/callback`
4. Copie o **Client ID** e gere um **Client Secret**.
5. Em `.env.local` (nunca no Git):
   ```
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   ```
6. Reinicie o servidor e abra `http://localhost:3100/admin/login`.
7. Para testar só o fator GitHub antes de Google/senha, use temporariamente:
   `ADMIN_FATORES=github`; depois volte para `google,github,senha`.
8. Em produção, troque `ADMIN_BASE_URL` para o domínio HTTPS e cadastre o callback
   correspondente no GitHub.

## Pendências

- Google OAuth do admin (rota + fator).
- Senha do admin (hash argon2 já gerado; formulário pendente).
- Dashboard completo e auditoria/IPs persistidos.
- OAuth GitHub não pode ser testado sem o app criado; o caminho fail-closed foi validado.

## Atualização — 2026-12-14

- OAuth App criado no GitHub: **LaudoRápido Admin (local)**, id `4113686`.
- Homepage: `http://localhost:3100`
- Callback: `http://localhost:3100/api/v1/admin/auth/github/callback`
- `GITHUB_CLIENT_ID` já está no `.env.local`.
- **Pendente:** o GitHub exigiu sudo/2FA para gerar o client secret. `GITHUB_CLIENT_SECRET` está vazio; a rota responde 503.
- Enquanto o secret não existir, `ADMIN_FATORES=google,senha` (2 fatores). Depois de gerar o secret, mude para `google,github,senha`.
- Google: o client existente “Laudo Rapido” recebeu o redirect `http://localhost:3100/api/v1/admin/auth/google/callback`; login Google + senha validado.

## Atualização — secret gerado

- `GITHUB_CLIENT_SECRET` configurado no `.env.local` (sem valor no repositório).
- `ADMIN_FATORES=google,github,senha`; login 3 fatores validado no navegador.
- O mesmo OAuth App agora tem dois callbacks: admin e login normal.
- Login normal ainda depende da migração `0022_identidades_oauth.sql` (DDL) e de o e-mail verificado do GitHub estar na allowlist.

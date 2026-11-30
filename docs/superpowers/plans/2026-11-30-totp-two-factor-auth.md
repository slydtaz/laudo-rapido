# Security: add authenticator-based two-factor authentication

## Diagnóstico inicial
O projeto atualmente não possui TOTP, segredo autenticador, desafios de segundo fator nem códigos de recuperação. O login por senha cria sessão diretamente após validar senha e e-mail verificado. A redefinição por link de e-mail não exige segundo fator.

## Arquivos envolvidos
- `src/lib/db/schema.ts`, nova migration e `src/lib/auth/*`
- `src/app/api/v1/auth/login/route.ts`
- `src/app/api/v1/auth/senha/redefinir/route.ts`
- novas rotas para configurar, confirmar, desativar e validar TOTP
- `src/app/(publico)/login/FormularioLogin.tsx` e área da conta
- `src/lib/auth/email.ts` para notificações por webhook

## Escopo de segurança
TOTP compatível com apps autenticadores (RFC 6238), segredo cifrado em repouso, confirmação antes de ativar, desafio de login de uso único e curta validade, códigos de recuperação com hash e uso único, rate limit, invalidação de sessões e trilha de auditoria. Redefinição de senha para contas com 2FA exigirá TOTP ou código de recuperação. Não enviar o segredo TOTP por e-mail.

## Dependência operacional
O webhook atual envia links de verificação e redefinição; será ampliado para avisos de segurança e códigos de recuperação somente se necessário. Não existe acesso comprovado ao provedor DNS/e-mail para criar caixas postais.

## Estado
PR de trabalho em rascunho. Este documento registra o diagnóstico e o escopo antes da implementação; não representa correção já aplicada.

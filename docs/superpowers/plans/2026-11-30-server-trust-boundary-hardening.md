# Server trust-boundary hardening

## Objetivo

Manter autenticação, autorização, identidade, empresa e permissões sob autoridade exclusiva do servidor. Campos manipuláveis no navegador, DOM, localStorage ou corpo de uma requisição nunca podem comprovar senha, sessão, papel ou empresa.

## Achados e correções desta etapa

- A `main` já valida no servidor se a empresa da sessão coincide com a empresa atual do usuário no banco. Essa proteção veio de uma mudança anterior e foi mantida; não foi duplicada neste PR.
- A rota de PDF agora aplica o filtro de empresa na consulta que efetivamente busca a visita, além da checagem de acesso anterior. Isso reduz a chance de uma futura alteração remover a proteção por engano.
- Rotas mutáveis que passam por `acessoOuErro()` rejeitam requisições com `Origin` diferente da origem da aplicação e `Sec-Fetch-Site: cross-site`.
- A política permite `Origin` ausente para clientes nativos e integrações legadas. Isso é uma exceção documentada, portanto não equivale a proteção CSRF universal.
- Testes cobrem sessão com tenant divergente, tentativa de usar flags falsas do cliente (`authenticated`, `senhaValida`, `isAdmin`), envio de empresa forjada, entrada com aparência de SQL e tentativas cross-origin/cross-site.

## Revisão de SQL injection

As consultas de aplicação examinadas usam o construtor parametrizado do Drizzle e templates `sql`. O único uso identificado de `sql.raw()` fica no executor de migrações, que executa arquivos SQL versionados no próprio repositório; os identificadores usados ali são constantes. Não foi confirmada uma query que concatene entrada controlada pelo usuário em SQL. Portanto, este PR não afirma que uma SQL injection foi encontrada ou que um pentest completo foi feito.

A entrada `Teste'); DROP TABLE usuarios; --` é testada como texto literal e permanece dado, sem alterar a estrutura nem o escopo da consulta.

## Revisão de XSS e bypass do front-end

Nas fontes examinadas não apareceram sinks diretos como `dangerouslySetInnerHTML`, `innerHTML`, `eval` ou `new Function`. O React escapa conteúdo textual por padrão. O front-end não é a fronteira de confiança: a senha é conferida comparando o hash Argon2 no servidor, e a sessão/permissões são recuperadas do banco. Esconder botão ou alterar estado local não substitui autorização no servidor.

## Limites e próximos trabalhos

Esta etapa não é uma certificação de segurança e não elimina todos os riscos. Permanecem para PRs separados: limites de corpo antes de parsear JSON/multipart; CSRF nos endpoints com cookie que ainda não usam `acessoOuErro()` (incluindo logout); conferência de headers de proxy usados no rate limit; CSP com nonce; auditoria de objetos privados no R2; privilégios e credenciais do banco; scanner de dependências e segredos; testes de isolamento de tenant para cada entidade e endpoint.

## Critérios de validação

Rodar a suíte completa `pnpm test`, build de produção `pnpm build`, validar o preview Vercel e testar rotas sem sessão e mutações cross-origin. Não mesclar se o CI da cabeça atual ou o preview falhar.
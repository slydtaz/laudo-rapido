# Análise técnica LGPD / privacidade — LaudoRápido

**Data:** 15/12/2026
**Base analisada:** branch `pr40`, commit `f112ffd` ("perf: otimiza bundles e carregamento, publica ads.txt, remove X-Powered-By e atualiza textos legais")
**Escopo:** `src/lib/legal/conteudo.ts`, `docs/compliance/*.md` e o código que implementa de fato coleta, armazenamento, compartilhamento, retenção e exclusão.
**Natureza:** documento técnico de apoio à revisão, produzido por leitura de código.

---

## 0. Ressalva (leia antes de usar este documento)

**Este documento não é parecer de advogado e não substitui parecer de advogado.** É uma conferência de coerência entre o texto legal publicado, o dossiê de conformidade e o código, feita por leitura de repositório. Não houve análise de caso concreto, não houve consulta a jurisprudência, a Resolução CD/ANPD nº 19/2024, a Resolução CD/ANPD nº 15/2024, a Resolução CD/ANPD nº 2/2022 nem o texto da Lei nº 15.352/2026 (mencionada no dossiê como alteração da LGPD) foram lidos na íntegra neste trabalho: as afirmações normativas aqui reproduzidas vêm do que o próprio dossiê do projeto registra e são apontadas como pontos a confirmar por advogado. Nenhum contrato com operador foi lido (o dossiê já os arquivou). Recomenda-se revisão jurídica profissional antes de: (a) tratar o serviço como "conforme" perante terceiros; (b) operar modelos de dados de saúde em volume; (c) ativar AdSense; (d) começar a cobrar.

Também fica registrado o que **não** foi possível verificar: o código e as migrações do repositório local, o painel do Cloudflare (região real do bucket R2), a região real do projeto Supabase, o contrato da Make/Celonis, o plano da Vercel em vigor e o estado real de produção (as afirmações sobre produção neste documento derivam do dossiê, não de inspeção do ambiente).

---

## 1. Sumário executivo

O texto legal público está **melhor documentado do que a média** e cita mecanismos concretos (Argon2, PKCE, cookies com atributos, bucket privado). Isso é raro e é um ativo. O problema não é o texto ser fraco: é o texto **estar desatualizado em relação ao código em pontos que importam**, e o **dossiê de conformidade estar congelado em um estado anterior do produto**.

Três achados dominam:

1. **O dossiê de conformidade está desatualizado em relação ao produto e, em pontos, contradiz o texto público.** O último commit que tocou `docs/compliance/` foi `6222106`; depois vieram os commits de planos/anúncios (`3718d26`), modelos com campos extras e link compartilhado (`98fe94d`), liberação do link público de entrega sem login (`b66d451`) e publicação do `ads.txt` (`f112ffd`). O `ROPA` (`docs/compliance/03-ropa-simplificado.md`) ainda descreve mídia em "URL pública no R2" — o código já usa bucket privado com chave (`src/lib/storage/client.ts:285-296`, `:369`, `:379`) e o texto público já diz "bucket privado" (`src/lib/legal/conteudo.ts:45`). O documento de pequeno porte (`docs/compliance/02-enquadramento-pequeno-porte.md:28`) afirma que "Dados financeiros / de saúde | Não coletados", e a **declaração assinada em 22/11/2026** repete a premissa de "não realizo tratamento de alto risco" — premissa que os modelos da categoria Saúde do próprio produto contrariam (`src/lib/modelos/prontos-saude.ts:26-185`: CPF, data de nascimento, sinais vitais, diagnóstico funcional, aptidão, intercorrências).
2. **O link público de entrega `/o/:token` é uma credencial permanente, criada por padrão, sem expiração, sem revogação, sem aviso e sem registro de acesso** (`src/lib/visita/service.ts:101`, `src/lib/visita/publico.ts:19-31`, `src/app/(publico)/o/[token]/page.tsx:26-41`). Ele expõe o nome do cliente na tela (`src/components/EntregaPublica.tsx:20-23`). Como o laudo pode conter dado sensível de saúde, a combinação "link sem expiração + dado sensível + sem log" é o risco operacional mais concreto do produto hoje.
3. **A Política de Cookies afirma que os anúncios são próprios, sem terceiros, e que a adoção de rede de terceiros "passaremos a exigir consentimento prévio" (`src/lib/legal/conteudo.ts:231-233`), enquanto `public/ads.txt:1` autoriza a Google AdSense como vendedor direto do domínio.** Não há script do AdSense no código e a CSP bloqueia terceiros (`next.config.ts:25`), então hoje a afirmação do texto é tecnicamente verdadeira — mas a autorização já está publicada e nada impede que a linha seja usada no dia em que o script entrar.

Prioridades (detalhamento na seção 7):

| # | Prioridade | Achado | Onde |
|---|---|---|---|
| 1 | **Alta** | Link `/o/:token` sem expiração, revogação, aviso ou log, com dado sensível possível | `src/lib/visita/service.ts:101` |
| 2 | **Alta** | Declaração de "não tratamento de alto risco" e ROPA desatualizados diante dos modelos de Saúde | `docs/compliance/02-...:28`, `docs/compliance/assinados/2026-11-22-...` |
| 3 | **Alta** | Exclusão de conta apenas suspende; não elimina laudos, mídia nem histórico | `src/app/api/v1/conta/exclusao/route.ts:197-222` |
| 4 | **Alta** | Papel do controlador vs. operador não distinguido quando o modelo é de saúde | `src/lib/legal/conteudo.ts:55-58,64-65` |
| 5 | **Alta** | `ads.txt` publicado contra a Política de Cookies | `public/ads.txt:1` |
| 6 | **Alta** | PDF sem qualquer ressalva de não-oficialidade, com assinatura do cliente | `src/lib/pdf/laudo.tsx:107-179` |
| 7 | Média | Política de Cookies incompleta (4 cookies admin, 2 chaves de localStorage, cache do SW) | `src/lib/admin/token.ts:24-27` |
| 8 | Média | Inventário de dados da Política omite relatos, logs admin, trilha de atividade, histórico, outbox, avatares | seção 3.2 |
| 9 | Média | Transferência internacional prometida em texto público sem anexo público | `src/lib/legal/conteudo.ts:78` |
| 10 | Média | Cláusula de crianças categórica e incorreta em contexto ocupacional | `src/lib/legal/conteudo.ts:119` |
| 11 | Média | Prazo e gatilho de incidente não comunicados ao titular | `src/lib/legal/conteudo.ts:113` |
| 12 | Média | Exportação não inclui bytes de mídia, histórico, relatos | `src/app/api/v1/conta/exportar/route.ts:95-135` |
| 13 | Baixa | Link `/m/:token` entre organizações sem aviso de dado sensível | `src/app/api/v1/modelos/importar/[token]/route.ts:27-53` |
| 14 | Baixa | Afirmações internas de código que não correspondem ao comportamento | seção 3.7 |

---

## 2. Método

Leitura integral de: `src/lib/legal/conteudo.ts`, `docs/compliance/README.md` e os cinco documentos do dossiê, `src/lib/auth/*`, `src/app/api/v1/auth/*`, `src/lib/visita/*`, `src/lib/storage/client.ts`, `src/lib/db/schema.ts`, `src/lib/modelos/*`, `src/lib/relatos/*`, `src/lib/admin/*`, `src/lib/saas/*`, `src/lib/offline/*`, `src/lib/pdf/laudo.tsx`, `src/components/AnuncioPlanoGratuito.tsx`, `src/components/EntregaPublica.tsx`, `src/components/ContaExclusao.tsx`, `src/middleware.ts`, `next.config.ts`, `public/ads.txt`, `public/sw.js`, `tests/paginas-legais.test.tsx`, `tests/ads-txt.test.ts`.

Histórico de commits consultado (`git log`) para datar a defasagem entre dossiê, texto legal e código.

Cada afirmação abaixo aponta `arquivo:linha`. Onde a divergência é entre dois documentos do próprio projeto, isso é dito explicitamente.

---

## 3. Divergências entre o texto legal e o funcionamento real

### 3.1 Cookies e armazenamento local

A Política de Cookies afirma: *"Nesta política listamos todos os mecanismos usados pelo LaudoRápido e o que cada um faz"* (`src/lib/legal/conteudo.ts:215`). A lista tem quatro itens (`:221-225`). O código tem mais.

**a) Quatro cookies do painel admin não constam da lista.**

| Cookie | Onde nasce | Onde morre | Duração |
|---|---|---|---|
| `sessao_admin` | `src/lib/admin/sessao.ts:98` | `src/middleware.ts:75-77` | 8 h (cookie de sessão, `src/lib/admin/sessao.ts:19,32-39`) |
| `admin_pendente` | `src/lib/admin/sessao.ts:108` | idem | 15 min |
| `admin_oauth_google` | fluxo admin | idem | — |
| `admin_oauth_github` | fluxo admin | idem | — |

Nomes em `src/lib/admin/token.ts:24-27`; limpeza pelo middleware em `src/middleware.ts:49-54,75-77`.

O problema não é só a omissão. O payload do cookie de sessão admin é assinado, mas **contém dado pessoal** — `ipHash`, `githubLogin`, `googleEmail` (`src/lib/admin/token.ts:14-22`, assinado em `:34-48`). Ou seja: um dado pessoal (login do GitHub, e-mail do Google, hash do IP) trafega dentro do cookie, sem constar da Política de Cookies. O texto atual diz que os cookies são "essenciais de autenticação" (`:221-222`) e "não é enviado a cada requisição" apenas para o armazenamento local (`:214`) — o que é verdade, mas omite que há um segundo sistema de sessão, independente do titular do produto, com dado pessoal dentro.

**b) Duas chaves de `localStorage` não constam da lista.**

- `laudo-rapido:fila-acoes:v1` (`src/lib/fila/acoes.ts:15`). Guarda **o corpo integral de requisições pendentes** (`:53-62`), incluindo `dados` da visita (nome do cliente, observações, campos extras) e fotos em base64 quando o envio falha. Isso é dado pessoal — e potencialmente dado sensível de saúde — em claro no navegador, sem criptografia, sem expiração automática (só sai quando o envio tem sucesso ou estoura 5 tentativas, `src/lib/fila/acoes.ts:114`).
- `laudo-rapido:tutorial:v1` (`src/components/TutorialPrimeiroUso.tsx:7`). Dado não pessoal, mas a Política diz "listamos todos os mecanismos".

**c) O IndexedDB guarda o token de entrega em claro.** A Política menciona "tokens de entrega pendentes" (`src/lib/legal/conteudo.ts:224`), o que é razoavelmente fiel ao store `entregas` (`src/lib/offline/db.ts:17-24,40-57`). Recomenda-se dizer explicitamente que o token do link público `/o/:token` fica armazenado no aparelho do técnico — e que, em aparelho compartilhado, isso é um vetor de acesso indevido ao laudo de outro tenant (o próprio código se preocupa com o particionamento por `empresaId`, `src/lib/offline/db.ts:33-38`).

**d) Cache do service worker.** A Política afirma que "o service worker não armazena dados em cache offline" (`src/lib/legal/conteudo.ts:107`). Isso é verdade quanto a dado pessoal: o SW não cacheia `/api/*`, `/o/*` nem `/login` (`public/sw.js:69-76`). Mas há cache de HTML (`/offline`, `public/sw.js:14`) e de assets estáticos (`.png`, `/_next/static/`, `public/sw.js:21-26,92-105`). A afirmação categórica "não armazena dados" está correta no essencial, mas convém trocar por "não armazena dados pessoais nem páginas de conteúdo em cache".

**e) Detecção de bloqueador.** A Política cobre (`:232`) e o código confirma elemento temporário, sem cookie, sem identificação (`src/lib/anuncios/detector.ts:26-44`). **Adequado como está.**

**f) Medição de anúncios.** `POST /api/v1/anuncios/evento` grava `anuncioId`, `tipo` e **`empresaId`** (`src/app/api/v1/anuncios/evento/route.ts:44-49`; tabela `src/lib/db/schema.ts:470-487`). O comentário do código diz *"Medição first-party, sem IP nem dado pessoal"* (`src/app/api/v1/anuncios/evento/route.ts:17`) — **isso é incorreto**: `empresaId` identifica a organização e, por ela, o técnico que logou. Além disso, `anuncios.impressoes`/`cliques` são contadores acumulados (`src/lib/db/schema.ts:461-462`) e o evento fica vinculado à empresa para sempre (sem expurgo). Nada disso aparece na Política de Privacidade nem na de Cookies.

**g) Canais de remoção.** A Política diz que o usuário pode "apagar cookies e dados do site nas configurações de privacidade do navegador" (`:245-246`). Falta o caminho de **retirar consentimento** (não se aplica hoje, pois não há consentimento) e falta o caminho de **desinstalar o PWA** (o IndexedDB é local, some com a remoção do app, mas a Política não diz isso).

### 3.2 Dados tratados que a Política de Privacidade não menciona

A seção "Dados tratados e finalidades" (`src/lib/legal/conteudo.ts:39-50`) tem nove itens. O banco tem mais de vinte tabelas com dado pessoal. Tabelas com tratamento relevante e **ausentes do texto**:

| Tratamento | Onde | Dado | Observação |
|---|---|---|---|
| Relatos / feedback | `src/lib/db/schema.ts:534-565`; `src/app/(app)/feedback/acoes.ts:92-102` | e-mail do autor, contato, `empresaId`, user-agent, descrição livre | Texto livre pode conter dado sensível. Enviado por webhook a e-mail pessoal (`src/lib/relatos/email.ts:10-15,110-146`) |
| Log de auditoria admin | `src/lib/db/schema.ts:490-507`; `src/lib/admin/store-db.ts:47-94` | `ipHash` (HMAC), `ipMascara`, detalhe textual | Pode conter e-mail do usuário (`src/app/api/v1/conta/exclusao/route.ts:209-215`). Retenção por contagem (últimos 1.000, `store-db.ts:85-90`), **sem prazo temporal** |
| Trilha de atividade da organização | `src/lib/db/schema.ts:332-346`; `src/lib/visita/service.ts:131-141` | título "Laudo de **&lt;nome do cliente&gt;**", ator, tipo | Guarda nome do cliente (titular da visita) fora do registro da visita, sem retenção declarada |
| Histórico de versões do laudo | `src/lib/db/schema.ts:163-176`; `src/lib/visita/historico.ts:36` | snapshot completo de `dados`, inclusive `camposExtras` | Cópia de dado sensível; **não sai na exportação** (`src/app/api/v1/conta/exportar/route.ts`) |
| Comentários do laudo | `src/lib/db/schema.ts:204-218` | corpo do comentário, autor | Só os do autor são exportados |
| Concessões por laudo | `src/lib/db/schema.ts:179-202` | quem recebeu acesso e em que nível | Compartilhamento interno com membros |
| Propostas | `src/lib/db/schema.ts:375-406` | `dados` do laudo proposto | Cópia de dado de cliente |
| Outbox de e-mails | `src/lib/db/schema.ts:352-368` | destinatário, assunto, **corpo com link de redefinição de senha em claro** (`src/lib/auth/conta.ts:80,220-221`) | Sem expurgo; credencial persistida em texto claro |
| Identidades OAuth (GitHub) | `src/lib/db/schema.ts:56-79`; `src/lib/auth/conta.ts:391-397,441-447` | `sub`, **`login` (usuário)**, `email` | A Política diz apenas "identificador `sub` do Google e, quando aplicável, do GitHub" (`conteudo.ts:41`) — omite `login` e o e-mail do GitHub |
| Sessões (tabela) | `src/lib/db/schema.ts:243-249` | hash do token, `usuarioId`, `empresaId`, expiração | A Política fala só do cookie |
| Avatar e logo da organização | `src/lib/db/schema.ts:34,51`; `src/lib/imagem/avatar.ts:28` | **imagem (data URL base64 no banco)** | Foto de pessoa e marca da empresa dentro do banco do Supabase; nada declarado |
| Alertas de laudo por e-mail | `src/lib/visita/alertas.ts:28-45` → `src/lib/email/despachar.ts:33-45` | nome do cliente, tipo, id do laudo | Sai do sistema para o e-mail de alertas da organização (provavelmente pessoal) e para a Make (transferência internacional) |
| Medição de anúncios | `src/app/api/v1/anuncios/evento/route.ts:44-49` | `empresaId`, `anuncioId` | Ver 3.1(f) |

Duas imprecisões pontuais no texto atual:

- **Verificação de e-mail.** A Política diz que a conta tem "verificação de e-mail" (`conteudo.ts:41`). No fluxo OAuth o e-mail é marcado como verificado sem que o LaudoRápido envie verificação alguma — a confiança é na asserção do provedor (`src/lib/auth/conta.ts:295,429`). O texto deveria distinguir "e-mail verificado pelo provedor de identidade" de "e-mail verificado pelo LaudoRápido".
- **`provedor` incorreto para contas GitHub.** `lerPerfil` infere o provedor de `senhaHash` (`src/lib/auth/conta.ts:508`) e reporta `google` para qualquer conta sem senha — inclusive GitHub. O usuário GitHub vê "Sua conta usa login Google" no fluxo de exclusão (`src/components/ContaExclusao.tsx:347`) e "login Google" no resumo de conta (`src/components/ContaExclusao.tsx:67`). É imprecisão de dado exibido ao titular; corrija a origem (`identidades_oauth.provedor`).

### 3.3 Links públicos: `/o/:token` e `/m/:token`

**`/o/:token` (link de entrega).** O texto público descreve o link (`conteudo.ts:46-47`) e manda o técnico "compartilhar apenas com o destinatário pretendido" (`conteudo.ts:64`, `src/lib/legal/conteudo.ts:157`). O que o código faz:

- o token é criado **por padrão, na criação da visita** (`src/lib/visita/service.ts:101`), com 24 bytes de entropia — bom;
- **não há expiração** (o ROPA já registra isso em `docs/compliance/03-ropa-simplificado.md:30,44`);
- **não há revogação**: o `token` é gerado no insert e nada no produto regenera ou anula; a única forma de "revogar" é excluir a visita;
- **não há registro de acesso**: `buscarVisitaPublica` faz um `select` e nada é logado (`src/lib/visita/publico.ts:19-31`);
- a página pública mostra **o nome do cliente** no cabeçalho (`src/components/EntregaPublica.tsx:20-23`) e serve o PDF com foto e assinatura;
- não há qualquer aviso de confidencialidade na página (`src/app/(publico)/o/[token]/page.tsx`), nem na interface de cópia do link (`src/app/(app)/visitas/nova/page.tsx:737-763`, `src/components/LaudoDetalhe.tsx:182-193`);
- `robots: { index: false, follow: false }` está aplicado (`src/app/(publico)/o/[token]/page.tsx:12-14`) — medida correta e louvável.

Para a maioria dos usos isso é aceitável. **Para o modelo de Saúde não é**: um link permanente que abre um PDF com sinais vitais e diagnóstico funcional, sem log e sem revogação, é risco de exposição indevida de dado sensível (art. 46, art. 11 e art. 48 em caso de vazamento). A mitigação de menor custo é técnica, não jurídica: token com expiração + botão "revogar link" + aviso de confidencialidade na página pública.

**`/m/:token` (link de modelo).** O texto é preciso (`conteudo.ts:44`; `src/lib/legal/conteudo.ts:164`) e o código bate: página pública sem sessão (`src/app/m/[token]/page.tsx:17-26`) e cópia para outra organização por usuário autenticado (`src/app/api/v1/modelos/importar/[token]/route.ts:27-53`).

Dois pontos merecem ajuste:

1. O texto diz que "o link não expõe laudos nem dados de clientes" (`conteudo.ts:44`). Isso é **verdadeiro quanto a dados de clientes, mas não quanto a dados sensíveis**: o link expõe a **estrutura** do modelo, incluindo rótulos como "Diagnóstico funcional", "Sinais vitais", "CPF", "Aptidão" (`src/lib/modelos/prontos-saude.ts:87-185`). A estrutura de um modelo de saúde, sozinha, já é informação sobre o tipo de tratamento que a organização faz. Reformule para "não expõe laudos nem dados de clientes, mas expõe a estrutura (rótulos e tipos) do modelo, que pode indicar a categoria de dados tratados — inclusive dados sensíveis".
2. O compartilhamento entre organizações é **sem aviso e sem trilha**: a cópia entra na outra organização sem evento de auditoria (`src/app/api/v1/modelos/importar/[token]/route.ts:41-53` não chama `registrarEvento`), e o modelo original não é notificado. Para modelo de saúde, quem "compartilhou" pode ter compartilhado sem saber o que aquilo permite.

### 3.4 Mídia no R2: o texto público está certo, o dossiê está errado

Esta é a divergência mais favorável do projeto — e ela está no sentido inverso ao que se costuma ver.

- **Código:** desde a mudança, mídia é gravada por chave privada `visitas/<id>/...` (`src/lib/storage/client.ts:369,379`) e lida pelo servidor com `GetObjectCommand` (`:298-324`); a leitura pública incorpora a imagem no PDF em base64 (`src/app/(publico)/o/[token]/page.tsx:32-37`, `src/lib/pdf/preparar-midia.ts`), sem expor URL de storage.
- **Texto público:** "Mídias: fotos e assinaturas são armazenadas em bucket privado no Cloudflare R2 e entregues pelo servidor apenas a quem tem acesso ao laudo ou ao link de entrega" (`conteudo.ts:45`). **Confere.**
- **Dossiê:** `docs/compliance/03-ropa-simplificado.md:28-29` diz "arquivo de imagem + **URL pública** no R2"; `docs/compliance/02-enquadramento-pequeno-porte.md:33` diz que fotos e assinaturas "trafegam com **URL pública** no Cloudflare R2" e conclui a partir daí a classificação de não-biometria. `docs/compliance/README.md:39` repete "Mídia com URL pública é acessível a quem receber a URL".

O dossiê, portanto, descreve um risco que o código já eliminou. Isso tem duas consequências:

1. O risco real de hoje é **menor** do que o dossiê sugere — o que é bom.
2. Mas o dossiê está **errado** e é o documento que o dono usa para decidir. Documento de conformidade errado é pior que ausente: ele produz decisões baseadas em premissa falsa. Corrija o dossiê (item 7.8).

Há uma ressalva técnica a registrar: o código mantém **migração de URL pública legada** (`src/lib/storage/client.ts:110-159`), ou seja, objetos antigos ainda referenciados por URL pública continuam acessíveis se a URL vazar, enquanto objetos novos não dependem de domínio público (`:74-80`). Isso deve constar do dossiê como transição com data.

### 3.5 `ads.txt` × Política de Cookies

**Texto atual** (`src/lib/legal/conteudo.ts:229-241`):

> *"O plano Gratuito exibe anúncios próprios do LaudoRápido, entregues pelo nosso domínio, sem cookies publicitários, pixels, perfilamento ou rastreadores de terceiros. Não há analytics de terceiros."*
> *"Se adotarmos uma rede de anúncios de terceiros, passaremos a exigir consentimento prévio e informaremos os operadores e as finalidades."*
> *"Se entrar qualquer cookie não essencial, rede de anúncios de terceiros, pixel ou rastreador, passaremos a exigir opt-in granular, botão de rejeitar tudo e forma simples de retirar o consentimento, conforme orienta a ANPD."*

**Realidade:**

- O slot de anúncio é first-party e controlado pelo banco (`src/components/AnuncioPlanoGratuito.tsx:90-91`; `src/lib/saas/anuncios.ts:37-70`); só o plano Gratuito exibe (`src/lib/saas/planos.ts:149-158,190-192`); não há pixel, analytics ou script de terceiros no código (grep por `gtag|sentry|posthog|@vercel/analytics|fbq|googlesyndication` → nenhum resultado); fontes são locais (`src/app/layout.tsx:13-22`); a CSP restringe a `default-src 'self'` e `img-src 'self' data: blob:` (`next.config.ts:25`).
- **Mas** `public/ads.txt:1` publica `google.com, pub-1903855512494155, DIRECT, f08c47fec0942fa0`, e há teste que **exige** esse conteúdo (`tests/ads-txt.test.ts:9`), e o runbook manda confirmar "a aprovação do site no painel do AdSense" (`docs/operacao-producao.md:76`).
- O `ctaUrl` do anúncio pode ser externo (`src/components/AnuncioPlanoGratuito.tsx:102,144-150`, `rel="noreferrer sponsored"`), e o `imagemUrl` pode apontar para fora (`:127-136`) — o qual a CSP bloqueará, mas o destino do clique não é controlado por ninguém.

**Leitura:** a afirmação do texto é hoje verdadeira, mas **o terreno está preparado para que deixe de ser**, e a publicação do `ads.txt` já é um ato que contradiz a política de cookies vigente. Quem lê só o texto público não tem como saber que o domínio está autorizado a vender inventário ao AdSense. Two options, ambas defensáveis:

- **(A) Remover o `ads.txt`** enquanto o AdSense não estiver ativo, ou
- **(B) Manter e reescrever a Política de Cookies** para dizer que o domínio está autorizado a exibir anúncios do AdSense caso essa integração seja ativada, descrevendo operadores (Google), dados (IP, cookies de publicidade), finalidade e a base do consentimento (opt-in com rejeição).

Recomendo **(A)** até a decisão sobre AdSense estar fechada (seção 8), porque o `ads.txt` só faz sentido se houver planos de ativar, e o `docs/superpowers/specs/2026-12-10-saas-planos-anuncios-design.md:185` registra "Anúncios de terceiros, AdSense, pixels ou retargeting" como fora do escopo do design de SaaS.

### 3.6 O dossiê de conformidade está congelado

`git log --oneline -- docs/compliance` retorna apenas `6222106` e `b9bd129`. Desde então, o produto ganhou: planos e anúncios, campos extras de modelo, link de modelo compartilhável, liberação do link público de entrega sem login, `ads.txt`, painel admin em Postgres e quatro cookies de admin. O dossiê não foi atualizado em nenhum desses eventos — apesar de o próprio `docs/compliance/README.md:23-25` exigir exatamente isso ("Se algo mudar, atualize o documento **e** o texto em `src/lib/legal/conteudo.ts` no mesmo commit").

Itens do dossiê hoje factualmente errados ou incompletos:

| Item | Onde | Problema |
|---|---|---|
| Mídia em "URL pública" | `03-ropa-simplificado.md:28-29`, `02-...:33`, `README.md:39` | Código já usa bucket privado |
| "Dados de saúde não coletados" | `02-...:28` | Modelos de Saúde coletam CPF, sinais vitais, diagnóstico (`src/lib/modelos/prontos-saude.ts:26-185`) |
| "registro persistido sem expurgo automático" (rate limit) | `03-ropa-simplificado.md:25` | O código apaga registros com mais de 24 h a cada gravação (`src/lib/auth/rate-limit.ts:60-63`) |
| Ausência de `camposExtras` no registro da visita | `03-ropa-simplificado.md:26` | `dados` inclui `camposExtras` (`src/lib/db/schema.ts:17-22`) |
| Ausência de relatos, logs admin, trilha, histórico, outbox, permissões | `03-ropa-simplificado.md:19-32` | 12 operações sem registro |
| "Não há tratamento baseado em consentimento" | `03-ropa-simplificado.md:15` | Segue true hoje; vira falso se AdSense entrar |
| Vercel Hobby sem DPA, Supabase em Singapura, região do R2 desconhecida | `01-transferencia-internacional.md:19-25` | Continua aberto; a Política pública promete informar país e mecanismo (`conteudo.ts:78`) |

### 3.7 Declarações internas do código que não correspondem ao comportamento

Registre, porque em uma eventual auditoria o comentário vira evidência:

| Declaração | Onde | Realidade |
|---|---|---|
| "Medição first-party, sem IP nem dado pessoal" | `src/app/api/v1/anuncios/evento/route.ts:17` | Grava `empresaId` (`:44-49`) |
| "Eventos de anúncio sem IP ou dado pessoal" | `src/lib/db/schema.ts:468-470` | idem |
| "Eventos … sem dados sensíveis no metadata" | `src/lib/db/schema.ts:328-331` | No caso do relato, o `detalhe` inclui o título do relato e o e-mail (`src/app/(app)/feedback/acoes.ts:109-115`) |
| "Mídia com URL pública" (dossiê) | `03-ropa-simplificado.md:28-29` | Bucket privado |

---

## 4. Bases legais, finalidade, retenção, direitos, encarregado, transferência internacional, incidentes, crianças e dados sensíveis

### 4.1 Bases legais — **inadequado como está** (prioridade alta)

A seção "Bases legais" (`conteudo.ts:52-59`) tem quatro parágrafos genéricos e nenhum diz **quem é o controlador de cada tratamento**. Isso é o problema central do documento, porque o LaudoRápido tem dois papéis distintos:

1. **Controlador** dos dados da conta, sessão, modelos, organização, preferências, logística do serviço (o técnico é o titular).
2. **Operador (ou, na prática, co-controlador) dos dados do cliente da visita** — nome, fotos, assinatura, campos extras, e eventualmente dado sensível de saúde. Aqui o controlador é o **profissional ou a clínica** que usa o serviço, que define a finalidade, a base legal e quem pode ver o laudo.

O texto atual diz o inverso do que deveria dizer em um ponto: ao listar "Execução de contrato para os dados de conta e de visitas" (`conteudo.ts:55`), ele afirma que a **execução de contrato** é a base para os dados de visita — mas o contrato do LaudoRápido é com o **técnico**, não com o cliente do técnico. A relação com o cliente do técnico é regida pelo contrato entre o técnico e o cliente, e é aí que nasce a base legal (execução de contrato, obrigação legal de prontuário, legítimo interesse, consentimento, tutela da saúde etc.).

O texto acerta ao deslocar a responsabilidade (`conteudo.ts:64-65`, `src/lib/legal/conteudo.ts:157`), mas **não qualifica o papel do LaudoRápido**. Quem lê a política entende que o LaudoRápido é controlador de tudo, inclusive de dado de saúde de terceiros que nunca contratuou com o serviço. Isso é exatamente o tipo de imprecisão que a ANPD e o Ministério Público questionam, e é fácil de corrigir.

**Correção sugerida (substituir a seção "Bases legais"):**

> *Bases legais por papel e por tratamento.*
> *O LaudoRápido atua como **controlador** dos dados da conta do técnico, das sessões, da organização, dos modelos, das preferências e da logística do serviço. Nesses tratamentos a base legal é a execução de contrato (art. 7º, V), a obrigação legal ou regulatória (art. 7º, II) e o legítimo interesse em segurança e prevenção a abuso (art. 7º, IX).*
> *O LaudoRápido atua como **operador** nos tratamentos em que a organização contratante coleta dados de seus próprios clientes (dados do laudo, fotos, assinaturas, campos extras, inclusive dados sensíveis de saúde). Nessa hipótese, o **controlador é o profissional ou a organização contratante**, que define a finalidade, a base legal aplicável (que, para dados sensíveis, exige observância do art. 11 da LGPD) e o círculo de pessoas autorizadas a ver o laudo. O LaudoRápido trata esses dados estritamente por instrução documentada da organização contratante, como operador, nos termos do art. 39 da LGPD.*
> *O LaudoRápido não atua como controlador dos dados de saúde dos pacientes/periciados e não define a finalidade do tratamento.*

> Nota: essa redação **não substitui** análise jurídica sobre o enquadramento exato (operador vs. controlador em co-processing) em cada cenário de uso, sobretudo quando o técnico é profissional liberal e não há organização por trás. Se há dúvida, trate como **compartilhamento de responsabilidade** e documente.

O `ROPA` (`docs/compliance/03-ropa-simplificado.md`) tem a mesma lacuna: a coluna "Titulares" diz "Cliente do técnico" sem indicar que o controlador desse tratamento é o cliente contratante.

### 4.2 Finalidade

Adequada no nível de conta/visita (`conteudo.ts:41-49`). Faltam finalidades **que existem no código e não estão declaradas**: manutenção do histórico de versões e da trilha de auditoria organizacional, mensuração de anúncios, antifraude no painel admin, geração de alertas por e-mail, e a própria manutenção do dossiê. Cada finalidade ausente é uma finalidade sem base legal mapeada. A seção "Dados tratados e finalidades" deve ganhar, no mínimo, os itens da tabela 3.2.

### 4.3 Retenção — **inadequado** (média/alta)

A seção "Retenção dos dados" (`conteudo.ts:82-87`) cobre: cookies (`:84`), "visitas, fotos e assinaturas mantidas enquanto a conta estiver ativa ou até pedido de exclusão" (`:85`) e "não existe hoje rotina automática de expurgo; pedidos são atendidos manualmente" (`:86`).

O que está errado:

- **Não há retenção declarada** para: relatos, logs de auditoria admin, trilha da organização, histórico de versões, comentários, permissões, propostas, outbox de e-mails, tokens de autenticação (o código grava `usadoEm` mas nunca apaga — `src/lib/auth/tokens.ts:58-73`), sessões expiradas (a tabela `sessoes` só é limpa por ação explícita) e identidades OAuth.
- **"Enquanto a conta estiver ativa" não é um prazo de retenção** — é um evento. E o evento nunca ocorre de fato: ver 4.4.
- **O expurgo do rate limit já existe** (24 h, `src/lib/auth/rate-limit.ts:60-63`), e o texto afirma o contrário (`:86`).
- **A tabela `emails_outbox` guarda link de redefinição de senha em texto claro** (`src/lib/db/schema.ts:352-368`; `src/lib/auth/conta.ts:220-221`) e não tem expurgo. Isso é um problema de segurança, não só de privacidade: um link de redefinição activo num banco sem expurgo é uma credencial dormindo.

**Texto sugerido para a seção "Retenção":**

> *Retenção por categoria de dado: (i) cookies de sessão e de fluxo OAuth: 7 dias e 10 minutos, respectivamente; (ii) registros de tentativa de login e bloqueios: até 24 horas / até o vencimento do bloqueio; (iii) tokens de verificação e de redefinição de senha: expiram em 24 horas e 30 minutos, respectivamente, e são invalidados após o uso; (iv) laudos, fotos, assinaturas, histórico de versões e comentários: enquanto a organização estiver ativa ou até pedido de eliminação, e por até 90 dias após o encerramento, prazo em que podem ser mantidos para fins de defesa e cumprimento de obrigação legal; (v) registros de auditoria do painel administrativo: até 1.000 eventos mais recentes; (vi) relatos e respostas de suporte: até 12 meses; (vii) logs de acesso e métricas de anúncios: agregados, sem vínculo com a organização, retidos por até 12 meses.*

E um item de processo: **criar um job de expurgo** (o projeto já tem rota de cron: `src/app/api/cron/emails/route.ts`, `src/app/api/cron/migracoes/route.ts`) para tokens usados, sessões expiradas, outbox processado e tentativas de login. Enquanto não existir, o texto honesto é "não há expurgo automático" — mas então a seção precisa dizer isso **por categoria**, não de forma genérica.

### 4.4 Direitos do titular — **inadequado** (alta)

O texto (`conteudo.ts:90-95`) é bom no espírito: cita o art. 18, o atendimento gratuito, o canal, a possibilidade de petição à ANPD e a autoatendimento.

Os problemas são estruturais:

**a) O "titular" da política não é o único titular, e o sistema não dá canal ao outro.** Quem usa o LaudoRápido é o técnico (titular da conta). O **cliente do técnico** — a pessoa fotografada, assinada, e cujo nome está no laudo — é outro titular, cujos dados estão no sistema, e **não tem nenhum canal com o LaudoRápido**. O caminho hoje é: o técnico recebe o pedido e encaminha. Isso é aceitável se **estiver escrito**; se não estiver, a política promete ao titular um canal que ele não tem. Pior: como o canal é um e-mail de pessoa física (`conteudo.ts:15`), o cliente final raramente saberá que ele existe.

**Correção sugerida:**

> *A Política se dirige a dois públicos. O **titular da conta** (o técnico) exerce os direitos do art. 18 diretamente pelos botões "Exportar meus dados" e "Excluir conta" ou pelo e-mail de contato. Os **titulares dos dados registrados em laudos** (os clientes do técnico) sãoOs titulares de dados de clientes finais... O técnico que utiliza o serviço é o controlador desses dados e, ao coletá-los, deve informar o cliente final sobre o tratamento,inclusive a existência deste operador, e encaminhar ao LaudoRápido as solicitações que receber. O LaudoRápido atende solicitações de titulares de laudos quando o técnico as encaminhar, sempre com confirmação da identidade do solicitante.*

**b) A exclusão de conta não exclui.** A rota de exclusão (`src/app/api/v1/conta/exclusao/route.ts:103-222`) valida identidade, cria um relato, **suspende** o usuário, apaga sessões e manda e-mail ("A eliminação definitiva dos dados retidos é feita pela administração", `:101-102`). O texto da interface diz "a administração do LaudoRápido recebeu o pedido por e-mail e concluirá a eliminação dos dados conforme as retenções legais aplicáveis" (`src/components/ContaExclusao.tsx:210-214`). Ou seja: **existe uma promessa de eliminação sem procedimento implementado**. Isso é o pior tipo de lacuna: gera expectativa de direito e cria passivo.

O que falta, para ser honesto e cumprível:

- eliminar (ou anonimizar) `visitas`, `fotos`, `assinaturas`, `visitas_historico`, `comentarios`, `visita_permissoes`, `propostas` do tenant quando o pedido é do **proprietário** da organização;
- apagar o objeto do R2 (`visitas/<id>/...`) — hoje não há função de delete no `src/lib/storage/client.ts` (só `PutObjectCommand` e `GetObjectCommand`, `:287-296`, `:298-324`), o que significa que **mesmo que alguém implemente a exclusão, a mídia fica no bucket**;
- decidir a retenção residual de laudos de clientes (que, em boa parte dos casos, o técnico precisa conservar por obrigação legal do seu próprio conselho ou por contrato com o cliente) — a resposta honesta é: a exclusão da conta remove os **dados da conta do técnico**, e os **laudos de clientes** seguem o ciclo de retenção definido pelo controlador (o técnico), com direito de expurgo mediante instrução. Isso precisa estar escrito assim.

**c) A exportação é incompleta.** `/api/v1/conta/exportar` (`src/app/api/v1/conta/exportar/route.ts:95-135`) entrega conta, organizações, pastas, laudos (com `dados` completo, incluindo `camposExtras`) e comentários do autor. **Não entrega**: os bytes das fotos e da assinatura (só metadados, `:120-127`), o histórico de versões, os relatos, as permissões concedidas, a trilha de atividade e a fila local do navegador. Para o art. 18, V (portabilidade), e para o art. 18, II (acesso), a ausência dos arquivos é uma lacuna material — o titular recebe metadados de fotos, não as fotos.

**d) Prazo.** O texto diz "atende os prazos legais" (`conteudo.ts:93`). O `ROPA` diz "imediato na forma simplificada ou até 15 dias na declaração clara e completa (art. 19)" (`03-ropa-simplificado.md:32`). Os dois textos devem concordar, e o prazo deve ser verificável: hoje não há registro de protocolo de atendimento a titular (o pedido de exclusão vira relato, os demais pedidos são e-mail sem numeração).

**e) Portabilidade em formato interoperável:** a exportação é JSON (`exportar/route.ts:138-144`), o que atende o art. 18, V, §2º. **Adequado.**

### 4.5 Encarregado (DPO) — **adequado, com ressalva**

O enquadramento como agente de pequeno porte (Res. CD/ANPD nº 2/2022, art. 2º, I e art. 11) está bem documentado em `docs/compliance/02-enquadramento-pequeno-porte.md`, com termo assinado (`docs/compliance/assinados/2026-11-22-declaracao-pequeno-porte.md`) e canal de comunicação disponível (art. 11, §1º). A dispensa é defensável **desde que** os gatilhos de reavaliação não ocorram (`:64-71`).

**Mas dois problemas concretos:**

1. **O teste de alto risco do art. 4º foi aplicado só pela metade.** O art. 4º exige cumulativamente um critério geral (larga escala **ou** afetação significativa de interesses e direitos fundamentais) e um critério específico (tecnologia emergente; vigilância de zona acessível ao público; decisão automatizada com perfilamento; **dados sensíveis ou de crianças/adolescentes/idosos**). O documento analisa a escala ("Uso inicial, sem indício de larga escala", `02-...:29`) e a decisão automatizada (`:26`), e **não avalia o segundo ramo do critério geral** ("afetação significativa de interesses e direitos fundamentais"), que é justamente o ramo que se ativa em dado de saúde e em avaliação ocupacional. Um tratamento de saúde ocupacional (ASO) e pericial **é**, por natureza, um tratamento que afeta significativamente direitos fundamentais — a Convenção do Bairro de Oitava, a proteção doellus employment, o uso secundário de dados de saúde no trabalho. E o produto **embutiu templates exatamente nesses dois cenários** (`src/lib/modelos/prontos-saude.ts:87-126` ASO; `:26-63` laudo médico pericial).

2. **A declaração assinada afirma "não realizo tratamento de alto risco"** — premissa que a categoria Saúde do próprio produto contraria. Não é necessário abandonar a dispensa de encarregado; é necessário **refazer a análise** à luz do produto atual e **corrigir o documento assinado** (ou complementá-lo com a ressalva "exceto quando a organização contratante utilizar modelos da categoria Saúde, situação na qual a organização deve indicar o seu próprio encarregado e assumir a gestão da relação com os titulares finais").

**Texto sugerido (adicionar à seção "Controlador e canal de contato"):**

> *O controlador do LaudoRápido atua como agente de tratamento de pequeno porte e, por isso, não indica encarregado de dados, mantendo canal de comunicação com o titular. **Quando a organização contratante utilizar modelos que impliquem tratamento de dados sensíveis — em especial os da categoria "Saúde" —, ou dados de crianças e adolescentes, a própria organização contratante deve indicar o seu encarregado, ministrar as bases legais específicas (art. 11 da LGPD) e responder diretamente aos titulares finais. O LaudoRápido não atua como encarregado da organização contratante.***

### 4.6 Transferência internacional — **inadequado no texto público** (média)

O texto promete algo que não cumpre:

> *"Quando isso ocorre, informamos a finalidade, o país de destino e o mecanismo de proteção adotado, nos termos da Resolução ANPD nº 19/2024. A relação dos operadores e o status da documentação de transferência ficam registrados no dossiê de conformidade deste serviço; solicitações de informação podem ser feitas pelo canal público de contato."* (`conteudo.ts:78`)

O "dossiê de conformidade" é um repositório interno (`docs/compliance/`), não um documento acessível ao titular. A afirmação "informamos a finalidade, o país de destino e o mecanismo" **não é cumprida em lugar nenhum visível ao titular**. Isso é pior do que a opção de escrever "alguns operadores processam dados fora do Brasil; solicite informações pelo canal". Prometer e não cumprir é o padrão que o art. 9º (informação clara) e o art. 33, §3º visam evitar.

Situação atual conforme o dossiê (`docs/compliance/01-transferencia-internacional.md:19-25`):

| Operador | Papel | País | Mecanismo | Situação |
|---|---|---|---|---|
| Google (OAuth) | controlador de identidade independente | global | Termos/Política (sem DPA no Gmail consumidor) | Documentado |
| GitHub (OAuth) | controlador de identidade independente | EUA (globais) | Termos de Serviço | **Não consta no dossiê** |
| Cloudflare R2 | operador | EUA | DPA v6.4, DPF/SCC/Global PRP | Região do bucket **não verificada** |
| Supabase (Postgres) | operador | Singapura | DPA + SCC UE; aditivo ANPD pendente | **Aguardando resposta** |
| Vercel (Hobby) | operador | EUA | DPA **não cobre Hobby** | **Decisão pendente** |
| Make/Celonis | operador (e-mail) | Celonis Inc. (EUA) | DPA Celonis, DPF/SCC UE | Contrato principal a confirmar |
| Vercel (logs de requisição, IP) | operador | EUA | — | Não mapeado no ROPA |

**Três correções necessárias:**

1. **Incluir o GitHub.** O login por GitHub existe (`src/app/api/v1/auth/github/route.ts`, `src/lib/auth/github.ts`), com escopo `read:user user:email` (`:29`), e o GitHub não aparece nem no ROPA nem na lista de operadores da Política (`conteudo.ts:71`).
2. **Publicar uma tabela de transferência** (ou um anexo da Política) com: operador, papel (controlador/operador), dados, país, mecanismo e status. Enquanto o Vercel Hobby e o Supabase em Singapura estiverem sem mecanismo ANPD reconhecido, a coluna "mecanismo" precisa dizer isso — o dossiê já segue essa regra (`:15`: *"enquanto houver status 'a conferir', não afirmar publicamente que determinado operador já tem cláusulas-padrão da ANPD"*), mas a Política pública não.
3. **Não prometer o que não existe.** Trocar "informamos a finalidade, o país de destino e o mecanismo de proteção adotado" por algo verdadeiro, por exemplo:

> *Alguns operadores processam dados fora do Brasil. Os operadores, os dados envolvidos, o país de processamento e o mecanismo de proteção aplicável estão listados na tabela "Operadores e transferência internacional", que acompanha esta política e é atualizada a cada mudança de fornecedor. Enquanto uma linha estiver marcada como "em verificação", não afirmamos que exista mecanismo ANPD para aquela transferência e o tratamento correspondente está sendo revisado para remoção do fluxo internacional.*

E, em paralelo, **fechar as três pendências do dossiê** (`01-transferencia-internacional.md:72-78`), que são decisões do dono: Vercel Pro ou resposta do suporte; região do R2 no painel; resposta da Supabase. Cada uma delas é mais relevante para a conformidade do que qualquer ajuste de redação.

### 4.7 Incidentes — **inadequado** (média)

Texto atual (única frase, `conteudo.ts:111-114`):

> *"Comprometemo-nos a comunicar incidentes de segurança relevantes pelo canal público ..., com as informações disponíveis e dentro dos prazos aplicáveis."*

Problemas:

- **Não menciona a ANPD.** O art. 48 e a Res. CD/ANPD nº 15/2024 exigem comunicação à ANPD em 3 dias úteis, e a comunicação ao titular também. Dizer apenas "pelo canal público" e omitir a ANPD é omissão de obrigação, não só de detalhe.
- **"Incidentes relevantes" não é o critério legal.** O art. 5º da Res. 15/2024 exige dois critérios cumulativos (afetação significativa **e** involvement de dados sensíveis, dados de crianças, dados financeiros, **dados de autenticação**, dados sob sigilo ou tratamento em larga escala). O produto tem **dados de autenticação** (cookies de sessão e de admin) e **pode ter dado sensível** — ou seja, o gatilho mais provável está no próprio código. O plano de incidente do projeto (`docs/compliance/04-plano-incidente.md`) está bem construído e chega a listar exatamente esses cenários (`:19`); o texto público é que não reflete isso.
- **Sem prazos, sem conteúdo mínimo, sem dupla via.** O plano de incidente tem tudo (`:41-61`), mas nada disso chega ao titular.
- **Não menciona o prazo em dobro do pequeno porte** (art. 14 da Res. 2/2022, aplicado em `04-plano-incidente.md:32`).

**Texto sugerido:**

> *Incidentes de segurança. Em caso de incidente que possa acarretar risco ou dano relevante a dados pessoais — o que inclui incidentes que afetem dados de autenticação, dados sensíveis, dados de crianças e adolescentes, dados financeiros ou grande volume de dados — comunicaremos a Autoridade Nacional de Proteção de Dados e os titulares afetados, em linguagem simples e individualizada, com as informações disponíveis sobre a natureza do incidente, as categorias de dados e titulares afetados, as medidas de segurança adotadas, os riscos possíveis e as medidas de mitigação. O prazo legal de comunicação é de 3 dias úteis contados do conhecimento do incidente, com o prazo em dobro previsto para agentes de tratamento de pequeno porte quando aplicável. O canal de contato para incidentes e dúvidas é o mesmo indicado acima.*

### 4.8 Dados de crianças e adolescentes — **inadequado** (média)

Texto atual, uma frase (`conteudo.ts:117-120`):

> *"O serviço não é-dirigido a crianças e não busca coletar dados delas."*

Duas afirmações, ambas Dairy:

1. **"Não busca coletar" é falso como descrição técnica.** O produto não tem verificação de idade, e o template de aptidão física (ASO) coleta "Nome do funcionário ou candidato", "CPF", "Empresa", "Cargo ou função" (`src/lib/modelos/prontos-saude.ts:87-126`). Um apprent contract (menor de 18) ou um candidato a primeiro emprego é um titular de dados que o produto happily aceita e cujo dado sensível de saúde (aptidão) é o objeto do tratamento. A mesma lógica vale para visita residencial com morador menor.
2. **"Não é dirigido a crianças"** é uma afirmação de marketing, não um controle. O que importa é dizer o que o usuário **não pode** fazer e o que o produto faz para evitar ou detectar.

A afirmação correta é a que está no `ROPA`/plano de incidente: os cenários de alto risco do art. 4º, II, 'd' incluem "dados de crianças/adolescentes/idosos" (`02-...:11`). Como o produto now embarca templates de saúde, isso precisa ser reavaliado.

**Texto sugerido:**

> *Crianças e adolescentes. O serviço é voltado a profissionais técnicos adultos e não é destinado a crianças ou adolescentes. O LaudoRápido não coleta dados de crianças por iniciativa própria e não implementa verificação de idade. **A organização contratante não deve registrar dados de crianças ou adolescentes em laudos, nem utilizar modelos que impliquem avaliação de saúde ou aptidão de menores, sem observar o art. 14 da LGPD (melhor interesse do titular), o consentimento específico e a base legal aplicável.** Se o laudo envolver menor, a organização contratante deve documentar a base legal, obter o consentimento do responsável legal quando cabível e manter esse registro fora do LaudoRápido.*

### 4.9 Dados sensíveis (saúde) — **parcialmente adequado, com lacunas estruturais**

**O que está adequado:**

- A política reconhece a existência de dado sensível e atribui ao profissional habilitado a observância das exigências legais e do conselho (`conteudo.ts:65`).
- Os Termos de Uso classificam os modelos prontos de Saúde como "apenas estruturas administrativas de campos", negatives de laudo/diagnóstico/parecer (`src/lib/legal/conteudo.ts:165`). **Essa redação é boa e deve ser preservada.**
- O `ROPA` e a análise de pequeno porte tratam corretamente fotos e assinaturas como documento, não biometria (`02-...:31-35`) — desde que a premissa "sem dados de saúde" (`:28`) seja corrigida.
- O modelo de autodescrição dos templates (`src/lib/modelos/prontos-saude.ts:1-9`) declara a intenção, o que é evidência de boa-fé.

**Lacunas:**

1. **Nenhuma menção a biometria.** O tratamento de foto e assinatura é feito sem reconhecimento automatizado, e essa é a razão pela qual a assinatura não é dado biométrico (art. 5º, II) — mas a política **não diz isso**. A justificativa existe apenas no dossiê (`02-...:33`). Declarar na política pública é o que blinda a posição se alguém questionar. Se no futuro houver verificação automatizada de assinatura ou reconhecimento facial, isso muda: precisa de nova base (art. 11), nova avaliação de alto risco e provável reavaliação da dispensa de encarregado.
2. **A base legal do dado sensível é do profissional, e isso não está no texto.** O texto diz que o profissional "deve observar as exigências legais" (`:65`), mas não diz qual a base legal aplicável ao tratamento de saúde (art. 11 da LGPD) nem que ela é **do controlador**, não do LaudoRápido. Ver 4.1.
3. **O tratamento de dado sensível pelo LaudoRápido precisa de instrução documentada.** Para que o LaudoRápido seja operador (art. 39), o contrato com a organização contratante precisa prever: suboperadores, finalidade, segurança, devolução/eliminação ao fim, auditoria e dever de assistência na resposta a incidentes. O contrato com o técnico (`src/lib/legal/conteudo.ts:139`) é genérico e não trata disso. **Este é um ponto que precisa de parecer jurídico**: a "documentação de instruções" do art. 39, §3º.
4. **Segregação que não existe.** Nada impede que a organização que usa templates de Saúde use o mesmo ambiente (mesma tabela, mesmo bucket) para outros. Isso é aceitável, mas o texto deveria informar que os dados de saúde **não são segregados tecnicamente** dos demais, para que o titular não acredite em isolamento que não existe. Alternativa: marcar o modelo como sensível e exigir confirmação no ato da emissão.

### 4.10 Segurança (medidas técnicas) — **adequado, com exagero pontual**

A seção (`conteudo.ts:105-108`) descreve com precisão Argon2, rejeição de propriedades extras no login, revalidação de sessão e tenant no banco, PKCE do Google, atributos dos cookies, consultas parametrizadas, escopo de tenant nas visitas e ausência de cache de dados no service worker. **Verifiquei todos esses pontos no código e todos conferem.** É o trecho mais bem construído do documento e deve ser preservado.

Ponto a ajustar: a frase diz "O fluxo Google usa PKCE" (`:107`), o que é verdadeiro — mas o fluxo **GitHub** usa `client_secret` em troca server-side, sem PKCE (`src/lib/auth/github.ts:35-63`). Um leitor técnico que teste o GitHub pode achar que o texto é omissivo. Acrescente: *"O fluxo do GitHub usa troca de código no servidor com_segredo do aplicativo, sem PKCE; o fluxo do Google usa PKCE."*

Também registre, no mesmo espírito de transparência:

- o hash de IP do painel admin é HMAC com segredo do servidor (`src/lib/admin/ip.ts:46-50`), e o IP é mascarado (`:53-72`) — isso é medida de minimização e vale ser declarado;
- a chave de rate limit é HMAC de IP+e-mail (`src/lib/auth/rate-limit.ts:31-35`), sem gravar os valores originais — o texto diz "chave derivada de IP + e-mail" (`:48`), o que é **preciso**;
- existe CSP com `default-src 'self'` e `frame-ancestors 'none'` (`next.config.ts:23-26`), `Strict-Transport-Security` com `preload` (`:30-33`) e `X-Content-Type-Options`/`Referrer-Policy`/`X-Frame-Options` (`:27-29`). Nada disso está na Política — e nada disso é comum. Declarar reduz o escopo do dever de segurança (art. 46).

### 4.11 Papel do produto: "LaudoRápido não é o emitente" — **adequado, mas só no texto**

Os Termos dizem que o PDF "tem valor documental, mas não substitui perícia, laudo técnico regulamentado nem orientação jurídica" (`conteudo.ts:123-126`) e que os modelos de Saúde "não constituem laudo, diagnóstico, prescrição ou parecer" (`src/lib/legal/conteudo.ts:165`).

Problema: **o PDF gerado não carrega nenhuma dessas ressalvas** (ver seção 5). A ressalva existe na política e nos termos, e não existe no documento que circula — que é o único que o terceiro vê.

### 4.12 Synchronize: o dossiê e o texto público precisam ser reconciliados

`docs/compliance/README.md:23-25` exige atualizar o documento e o texto no mesmo commit. Os dois documentos estão em estados diferentes do produto. Sugestão de processo, que é mais barato que reescrever tudo:

1. Tratar `src/lib/legal/conteudo.ts` como a **fonte da verdade pública** e reescrevê-lo nesta rodada (itens da seção 7).
2. Tratar `docs/compliance/03-ropa-simplificado.md` como o **registro operacional** e atualizá-lo junto (12 operações novas + correções de mídia, expurgo e campos extras).
3. Reemitir a **declaração de pequeno porte** com data nova, incorporando a ressalva sobre modelos de saúde.
4. Fixar uma data de revisão periódica (ex.: a cada trimestre ou a cada release que toque `src/lib/db/schema.ts`, `src/lib/storage/client.ts`, `src/lib/auth/*` ou `src/lib/legal/conteudo.ts`) — com um teste automatizado que falhe quando o schema ganha tabela nova sem update do ROPA. Isso é barato: já existe `tests/paginas-legais.test.tsx` que trava `VIGENCIA`; falta o equivalente para o ROPA.

---

## 5. Modelos prontos de Saúde e modelos personalizados: risco de o produto parecer emitir laudo oficial

### 5.1 O risco, descrito

O LaudoRápido não emite laudo médico. Mas **o artefato que ele produz tem a aparência de um documento oficial**, e essa aparência é_created pelo próprio produto:

- o PDF se intitula **"Relatório de Visita"**, com o nome da organização como cabeçalho em destaque (`src/lib/pdf/laudo.tsx:118-123`);
- o template de Saúde "Laudo médico pericial" produz campos como "Queixa principal", "Histórico relatado", "Exame físico objetivo", "Exames complementares apresentados", **"Considerações e conclusão"**, "Profissional examinador", "Registro no conselho (CRM, CREFITO ou equivalente)" (`src/lib/modelos/prontos-saude.ts:26-63`);
- o PDF renderiza esses campos com rótulos em negrito, em "seções", como um relatório (`src/lib/pdf/laudo.tsx:133-146`);
- o PDF inclui **assinatura manuscrita digitalizada** (`src/lib/pdf/laudo.tsx:166-175`) com a legenda **"Assinado por &lt;nome do cliente&gt;"** (`:172`) — ou seja, em um laudo pericial, o documento aparece assinado pelo **paciente/periciado**, e o profissional aparece apenas como campo de texto;
- o PDF **não tem** nenhuma das ressalvas que os Termos e a Política prometem: não diz que não é documento oficial, não diz que substitui perícia, não identifica o emissor, não tem número de registro, não tem data/hora de emissão do documento (só "Capturado em", `:147-152`), não tem "gerado eletronicamente", não tem aviso de sigilo, não tem numeração de páginas, e o rodapé é uma linha de marketing — "LaudoRápido — laudo de visita técnica" (`:176`).

Resultado: um documento com aparência pericial, assinado pelo paciente, sem identificação do profissional emissor e sem ressalva, que pode ser apresentado a um empregador, a uma seguradora, a uma repartição ou a um Juizado. **A proteção atual é jurídica e está no site; o documento que circula é mudo.** Se esse documento for usado fora do contexto que o emissor controlava, a responsabilidade recai sobre o profissional (que é quem deveria ter validado), mas a imagem do produto e a impugnações do documento ficam expostas. Há também risco de **falsificação** de assinatura em documento com aparência oficial.

### 5.2 Recomendações

**Produto (PDF) — alta prioridade.** Um aviso, no rodapé, em todas as páginas, de no máximo duas linhas, com que não pode falhar:

> *Documento gerado eletronicamente pelo LaudoRápido em &lt;data/hora&gt;. Registro de visita técnica. Não constitui laudo pericial, relatório médico, atestado, parecer ou documento oficial, não substitui exame ou avaliação por profissional habilitado e não possui valor perante conselhos profissionais, órgãos de classe ou autoridades públicas. A responsabilidade técnica e civil é do profissional ou da organização emissora. Contém dados pessoais: não divulgue sem autorização do titular.*

Isso resolve em uma linha o problema de aparência de oficialidade, sem mudar o layout. Se houver restrição de espaço, colocar o aviso na **primeira** página e um rodapé curto nas demais.

**Produto (PDF) — alta prioridade.** Substituir a legenda "Assinado por &lt;cliente&gt;" (`:172`) por rótulo neutro que não confunda: **"Assinatura registrada durante a visita"**, com o nome do signatário como metadado da linha, e nunca com papel de "perito". Se o template exigir identificação do profissional (o campo "Profissional examinador" do template de pericial existe), o PDF deve renderizar esse campo em seção própria e com o registro de conselho — mas como **dado informado pelo usuário**, com a ressalva de que o sistema não o verifica.

**Produto (modelos) — média prioridade.** Recomenda-se:

1. **Renomear** os modelos prontos para reduzir a aparência de documento emitido pelo produto: "Laudo médico pericial" → "Ficha de avaliação pericial (estrutura)" ou "Roteiro de laudo pericial"; "Laudo de aptidão física (ASO)" → "Ficha de exame admissional (estrutura)"; "Relatório de atendimento clínico" → "Ficha de registro clínico (estrutura)"; "Evolução de enfermagem" → "Ficha de evolução de enfermagem (estrutura)"; "Relatório de avaliação funcional" → "Ficha de avaliação funcional (estrutura)".
2. **Exibir aviso no momento de usar um modelo da categoria Saúde**, no editor e na tela de nova visita: "Este modelo coleta dados pessoais sensíveis de saúde. A base legal e o consentimento (quando aplicável) são responsabilidade do profissional responsável. O LaudoRápido não emite documento oficial e não substitui o documento previsto pelo conselho profissional."
3. **Exigir confirmação única** (não um bloqueio) de que o usuário é profissional habilitado responsável pela emissão, no primeiro uso de qualquer modelo da categoria Saúde, com registro do aceite (data, id do usuário, id do modelo). Isso documenta a "instrução documentada" do art. 39 e cria evidência de boa-fé. É mais simples que exigir credencial de conselho.
4. **Não bloquear** a categoria Saúde (os modelos foram produzidos por decisão de produto): bloquear gera contorno e não reduz risco. O que reduz risco é a ressalva, o registro do aceite e a ausência de aparência oficial.

**Produto (uso de link público com modelo de saúde) — média prioridade.** Ao gerar o link `/o/:token` para um laudo cujo modelo é da categoria Saúde, exibir aviso específico: "Este laudo pode conter dados pessoais sensíveis. O link funciona como credencial: quem o tiver consegue ver o documento. Compartilhe apenas com o destinatário." E, de preferência, **oferecer expiração** nesse fluxo.

**Termos (papel do profissional) — média prioridade.** Os Termos atribuem ao profissional "a base legal aplicável" (`src/lib/legal/conteudo.ts:165`), o que está correto, mas omite a fiscalização de requisitos técnicos. Acrescentar:

> *O profissional habilitado responsável pela emissão é o único responsável pela **(i)** licitude da coleta e da base legal de cada dado do laudo, inclusive dados sensíveis; **(ii)** autenticidade do registro profissional informado; **(iii)** emissão do documento nos termos exigidos pelo respectivo conselho profissional, que pode ser diferente do documento gerado pelo LaudoRápido; **(iv)** guarda dos documentos conforme a legislação setorial e os prazos de prescrição e de retenção que lhe são aplicáveis; e **(v)** verificação da identidade e do consentimento do titular, quando necessário. O LaudoRápido fornece a ferramenta de registro e entrega e não confere habilitação profissional nem conformidade setorial.*

**Politica de Privacidade — média prioridade.** Completar a seção "Dados de terceiros" (`:62-66`) com a sugestão da seção 4.1 (papel controlador/operador, art. 11, art. 39).

**Não fazer:** não tente "blindar" o produto contra o uso profissional correto com texto. O produto foi feito para uso profissional e o uso correto é legítimo. O risco não vem do uso; vem da **aparência de documento oficial sem ressalva** e da **falta de controle sobre o link público**.

### 5.3 Modelos personalizados (sem categoria Saúde)

O risco é menor e está coberto. A política diz que modelos têm "nome, descrição, categoria, campos, rótulos, vínculo de autoria e datas" (`conteudo.ts:43`) e que o link `/m/:token` expõe a estrutura (`:44`).

Dois ajustes:

- **Nomes e rótulos são dados pessoais?** Não, em regra — são configuração da organização. Mas um campo rotulado "Nome do paciente" **é** um indício de tratamento sensível e deve ser tratado como tal na análise (é a mesma função do rótulo). Recomenda-se, em produto, sinalizar automaticamente um modelo como **"possui campos compatíveis com dado sensível"** quando os rótulos casarem com termos como CPF, RG, diagnóstico, sinais vitais, medicação, alergia, prontuário, evolução, exame, laudo, aptos. Isso permite: (i) exigir o aceite profissional; (ii) exibir o aviso ao gerar o link `/o`; (iii) registrar o modelo como sensível no ROPA.
- **Modelo compartilhado fora da organização:** cópia sem evento de auditoria e sem notificação (`src/app/api/v1/modelos/importar/[token]/route.ts:41-53`). Registrar o evento e incluir na política: "ao compartilhar um modelo com link, o modelo e seus campos passam a ser visíveis a qualquer pessoa com o link, e podem ser copiados para outra organização; o LaudoRápido registra o compartilhamento e a cópia na trilha de auditoria da organização de destino."

---

## 6. Anúncios first-party do plano Gratuito, AdSense e `ads.txt`

### 6.1 O que existe

- Slot de anúncio first-party no painel do técnico (home e histórico) — `src/components/AnuncioPlanoGratuito.tsx`, usado em `src/app/(app)/page.tsx:232` e `src/app/(app)/visitas/page.tsx:679`.
- Conteúdo do anúncio vem do banco (tabela `anuncios`, `src/lib/db/schema.ts:443-464`), com fallback para um anúncio padrão do próprio produto (`AnuncioPlanoGratuito.tsx:17-43`). **Não há HTML livre**: o componente React é a única camada de renderização — decisão de segurança boa.
- Somente o plano Gratuito exibe anúncios (`src/lib/saas/planos.ts:149-158,190-192`; `src/app/api/v1/anuncios/evento/route.ts:25-26`).
- Detecção de bloqueador: elemento no DOM, sem cookie, sem identificação (`src/lib/anuncios/detector.ts:26-44`).
- Sem analytics de terceiros, sem pixel, sem script de terceiros no código; fontes locais; CSP `default-src 'self'` (`next.config.ts:25`).
- **Anúncio não aparece em laudo, PDF, entrega pública ou assinatura** — garantido pelo comentário em `AnuncioPlanoGratuito.tsx:54-57` e pela fato de o slot ser só nas duas rotas do `(app)`. **Isso é importante e deve ser declarado publicamente**, porque é a principal objeção do técnico que trabalha com dado de cliente.
- O anúncio pode ser fechado pelo usuário (`AnuncioPlanoGratuito.tsx:162-169`) — mas o fechamento é só de estado de componente, não persistido: ao recarregar a página, o anúncio volta (`bloqueado`/`fechado` são `useState`). Se o usuário fecha o anúncio, a experiência é inconsistente. Isso é QoL, não privacidade — mas se o usuário pedir "não quero mais ver anúncios", hoje não há como honoring. **Tratar a reclamação mais comum antes que ela vire incidente.**

### 6.2 O problema: `ads.txt`

`public/ads.txt:1` = `google.com, pub-1903855512494155, DIRECT, f08c47fec0942fa0`. Há teste que exige exatamente esse conteúdo (`tests/ads-txt.test.ts:9`) e runbook que fala em "aprovação do site no painel do AdSense" (`docs/operacao-producao.md:76`).

Consequências, em ordem de gravidade:

1. **Contradição com a Política de Cookies publicada** (`:231-233`), que afirma "sem rastreadores de terceiros" e promete consentimento apenas "se adotarmos". O `ads.txt` já é a autorização para o AdSense vender o inventário do domínio — o passo seguinte (carregar o script) é o que de fato dispara cookies. Quem auditar sees a autorização e pode concluir que o texto é enganoso.
2. **Contato com os dados do técnico.** O `pub-XXXX` é vinculado à conta do AdSense do controlador — provavelmente um CNPJ/CPF e dados de pagamento. O controlador é pessoa física sem CNPJ informado (`conteudo.ts:27`). Isso é um ponto de atrito entre a política ("pessoa física, sem CNPJ informado") e o requisito do AdSense (identificação de pessoa jurídica e dados fiscais para pagamento). Não é incompatibilidade jurídica em si, mas é uma inconsistência de narrativa que convém resolver: **ou** o AdSense é ativado e a política passa a declarar a pessoa jurídica/CPF e o CNPJ do anunciante, **ou** o `ads.txt` sai.
3. **O plano Vercel Hobby é "non-commercial, personal use only"** (registrado em `docs/compliance/05-caminhos-sem-email.md:60`). Monetizar o site com AdSense é uso comercial — conflito de plano, já apontado no próprio dossiê (`:67`), independente da LGPD.
4. **Se o AdSense for ativado depois**, o efeito é imediato e mensurável: cookies de publicidade (third-party), perfilamento e — com o CSP atual (`default-src 'self'`) — o script nem carregaria sem revisão da CSP. A revisão da CSP seria o primeiro passo de uma quebra de consentimento que ninguém documentou.

### 6.3 O que eu recomendo

**Decisão recomendada: remover `public/ads.txt` agora** (e o teste correspondente), enquanto o AdSense não estiver ativado, e revisar a decisão quando houver plano de receita. Alternativa aceitável: manter o arquivo, mas **reescrever a Política de Cookies** para refletir a realidade em vez do cenário ideal — e, nesse caso, o texto tem que dizer, obrigatoriamente:

> *Anúncios: o plano Gratuito exibe anúncios próprios do LaudoRápido, sem cookies de terceiros, sem pixel e sem perfilamento. **O domínio está autorizado (ads.txt) a exibir anúncios do AdSense da Google; caso essa integração seja ativada, o serviço exibirá cookies e pixels de publicidade da Google.** Nesse caso, esta política deverá informar, antes de qualquer cookie ser gravado: os operadores (Google LLC e parceiros do AdSense), os dados tratados (endereço IP, identificadores de cookie e de publicidade, dados de navegação), as finalidades (exibição de publicidade, medição, prevenção de fraude), o país de processamento (servidores globais da Google), o mecanismo de consentimento (opt-in com botão "rejeitar tudo" e forma simples de retirada) e a forma de opt out.*

Não recomendo a terceira via (manter o `ads.txt` e continuar o texto atual): é a única que deixa o produto numa posição em que, no dia em que o script entrar, o site passa a publicar cookies de publicidade com base em um texto que promete o contrário.

**Independentemente da decisão do AdSense, a Política de Cookies precisa de três correções agora:**

1. **Inventário completo** (ver 3.1): os 4 cookies admin, as 2 chaves de `localStorage`, o cache do service worker e a medição de anúncios (`empresaId`).
2. **Declaração de que anúncios não aparecem em laudos, PDF, entrega pública ou assinatura** — o que é verdade (`AnuncioPlanoGratuito.tsx:54-57`) e o que mais importa ao técnico. É um diferencial do produto e não está escrito.
3. **Se o destino do anúncio for externo, dizer.** `ctaUrl` pode apontar para fora (`AnuncioPlanoGratuito.tsx:102,144-150`): ao clicar, o usuário sai para um site de terceiro, que poderá gravar seus próprios cookies, sob a política daquele site. O texto atual diz que os anúncios são "entregues pelo nosso domínio" (`:231`), o que não é verdade para o destino do clique.

**E a medição de anúncios precisa de base legal declarada.** `emuncioEventos` com `empresaId` (`:44-49`) é tratamento de dado pessoal (o titular é a organização e os técnicos). Base legal sugerida: legítimo interesse em medir a eficácia do inventário próprio (art. 7º, IX), com a mitigação de não coletar IP e de não granular além do evento. E uma retenção declarada (12 meses) para os eventos.

---

## 7. Plano de ação priorizado

### 7.1 Alta — fazer antes de qualquer crescimento de uso

**A1. Link público `/o/:token`: expiração, revogação e aviso.**
Arquivos: `src/lib/visita/service.ts:101`, `src/lib/visita/publico.ts:19-31`, `src/app/(publico)/o/[token]/page.tsx`, `src/app/api/v1/visitas/[id]/route.ts`, `src/components/EntregaPublica.tsx:20-23`.
Ação: (a) gerar o token **sob demanda**, no momento em que o técnico decide entregar, em vez de no insert da visita; (b) adicionar `expiraEm` (por exemplo, 90 dias, configurável por organização) e revogação manual; (c) registrar acesso (data, IP mascarado, user-agent) para o log de auditoria — que já existe (`admin_eventos`), mas não para a entrega pública; (d) exibir na página pública: "Documento com dados pessoais. Link pessoal do destinatário. Se você não deveria estar vendo esta página, não compartilhe o endereço e avise &lt;CONTATO&gt;."; (e) eliminar o nome do cliente do cabeçalho público ou substituí-lo por "Laudo de visita".
Efeito colateral: muda o `ROPA` (`03-ropa-simplificado.md:30,44`) e o texto público (`conteudo.ts:46-47`).

**A2. Papel controlador/operador e base legal de dado sensível.**
Arquivo: `src/lib/legal/conteudo.ts:52-66`.
Ação: reescrever "Bases legais" conforme a seção 4.1 e completar "Dados de terceiros" com art. 11 e art. 39. Exigir revisão jurídica do enquadramento (operador vs. controlador em co-processing) — item que este documento **não** resolve.

**A3. Exclusão que exclui.**
Arquivos: `src/app/api/v1/conta/exclusao/route.ts:197-222`, `src/lib/storage/client.ts` (falta `DeleteObjectCommand`), `src/components/ContaExclusao.tsx:209-214`.
Ação: implementar eliminação/anonimização de `usuarios`, `identidades_oauth`, `sessoes`, `visitas`, `fotos`, `assinaturas`, `visitas_historico`, `comentarios`, `visita_permissoes`, `propostas`, `pastas` do tenant e o objeto do R2; **ou** mudar o texto da interface e da política para dizer exatamente o que acontece ("a exclusão da conta remove os dados da conta e suspende o acesso; os laudos de clientes seguem o ciclo de retenção definido pelo controlador — o profissional — e podem ser eliminados mediante instrução"). A primeira opção é o que a política atual promete; a segunda é o que o código faz. **Não deixe os dois textos divergentes.**

**A4. Ressalva no PDF.**
Arquivo: `src/lib/pdf/laudo.tsx:107-179`.
Ação: incluir, em todas as páginas, o aviso da seção 5.2; corrigir a legenda "Assinado por &lt;cliente&gt;" (`:172`); incluir data/hora de emissão e identificação do emissor como campo informado; manter o rodapé curto.

**A5. `ads.txt` × Política de Cookies.**
Arquivos: `public/ads.txt:1`, `tests/ads-txt.test.ts`, `src/lib/legal/conteudo.ts:229-241`.
Ação: decidir entre remover o `ads.txt` (recomendado) ou reescrever a Política de Cookies conforme 6.3. Decisão do dono.

**A6. Reemissão da análise de alto risco e da declaração de pequeno porte.**
Arquivos: `docs/compliance/02-enquadramento-pequeno-porte.md:28,31-35,64-71`, `docs/compliance/assinados/2026-11-22-declaracao-pequeno-porte.md`.
Ação: reavaliar o art. 4º da Res. 2/2022 **incluindo o segundo ramo do critério geral** ("afetação significativa de interesses e direitos fundamentais"), diante dos modelos de Saúde; reemitir a declaração com data nova e ressalva expressa sobre modelos de saúde; atualizar o gatilho "tratar dados de saúde" (`:68`), que hoje está escondido dentro do gatilho de biometria.

**A7. Dossiê: sincronizar com o código.**
Arquivos: `docs/compliance/03-ropa-simplificado.md` (12 operações novas + mídia privada + expurgo de 24 h + `camposExtras`), `docs/compliance/01-transferencia-internacional.md` (incluir GitHub), `docs/compliance/README.md:39`.
Ação: reescrever o ROPA incluindo as operações ausentes da tabela 3.2.

### 7.2 Média

**M1. Política de Cookies completa** (3.1): inventário real (4 cookies admin com payload e duração, 2 chaves de localStorage, cache do SW, medição de anúncios), mais a declaração "anúncios não aparecem em laudo/PDF/entrega".

**M2. Retenção por categoria** (4.3) + job de expurgo no cron já existente (`src/app/api/cron/emails/route.ts`): tokens usados, sessões expiradas, outbox processado, tentativas de login (já tem expurgo, mas com o `RLS` do texto corrigido).

**M3. Transferência internacional com anexo público** (4.6): tabela operador/papel/dados/país/mecanismo/status + fechar Vercel (Pro ou resposta do suporte), região do R2, resposta da Supabase, contrato Celonis.

**M4. Incidentes** (4.7): mencionar ANPD, prazos (3 dias úteis; dobro para pequeno porte), conteúdo mínimo, link para o procedimento resumido.

**M5. Crianças e adolescentes** (4.8): reescrever a seção.

**M6. Direitos do titular — titular de laudo** (4.4): canal e dever de encaminhamento; exportação completa (bytes de mídia, histórico, relatos) e retenção do token de exclusão.

**M7. Sinais vitais no código** (4.9): declarar que fotos e assinaturas são registro documental sem reconhecimento biométrico automatizado; declarar que a organização contratante é controladora e deve indicar encarregado quando usar a categoria Saúde.

**M8. Modelos de Saúde** (5.2): renomear, aviso no uso, aceite do profissional habilitado, marcação automática de "modelo com possível dado sensível".

**M9. Ruptura da política de privacidade de um documento interno** (4.6): trocar "o dossiê de conformidade deste serviço" por "a tabela abaixo/anexo".

### 7.3 Baixa

**B1.** `/m/:token`: avisar que a estrutura pode indicar categoria de dado sensível; registrar evento de cópia na organização de destino; permitir revogação do link de modelo.

**B2.** Corrigir `provedor` de contas GitHub (`src/lib/auth/conta.ts:508`, `src/components/ContaExclusao.tsx:67,347`).

**B3.** Persistir o fechamento do anúncio (`AnuncioPlanoGratuito.tsx:70,162-169`) — evita reclamação e é barato.

**B4.** Corrigir comentários internos que descrevem comportamento inexistente (`src/app/api/v1/anuncios/evento/route.ts:17`; `src/lib/db/schema.ts:468`).

**B5.** Declarar as medidas de segurança já existentes e não declaradas: CSP, HSTS com preload, HMAC de IP, `robots noindex` da página de entrega (`src/app/(publico)/o/[token]/page.tsx:12-14`).

**B6.** Teste automatizado que falhe quando `src/lib/db/schema.ts` ganhar tabela nova sem update do ROPA e do texto legal (análogo ao `tests/paginas-legais.test.tsx:10`).

**B7.** Migrar o `public/ads.txt` para remoção condicional, ou vigiar a publicação do script do AdSense por revisão de CSP (`next.config.ts:25`).

### 7.4 Rascunhos de redação prontos para colar em `src/lib/legal/conteudo.ts`

> **Privacidade — "Bases legais" (substitui `conteudo.ts:53-59`)**
>
> *O LaudoRápido atua como **controlador** dos dados da conta do técnico, das sessões, da organização, dos modelos, das preferências e da logística do serviço. Nesses tratamentos a base legal é a execução de contrato (art. 7º, V), o cumprimento de obrigação legal ou regulatória (art. 7º, II) e o legítimo interesse em segurança, prevenção a abuso e continuidade do serviço (art. 7º, IX).*
> *O LaudoRápido atua como **operador** nos tratamentos em que a organização contratante coleta dados de seus próprios clientes — dados do laudo, fotos, assinaturas e campos extras, inclusive dados sensíveis de saúde. Nessa hipótese, o **controlador é o profissional ou a organização contratante**, que define a finalidade, a base legal (que, para dados sensíveis, exige observância do art. 11 da LGPD) e o círculo de pessoas autorizadas a acessar o laudo. O LaudoRápido trata esses dados estritamente por instrução documentada da organização contratante.*
> *O consentimento (art. 7º, I e art. 11) é a base usada pelo titular da conta apenas quando necessário. Nenhum uso atual de dados de terceiros depende de banner de consentimento.*

> **Privacidade — nova seção "Direitos dos titulares dos laudos" (inserir após `conteudo.ts:96`)**
>
> *Os titulares dos dados registrados em laudos (os clientes do técnico) exercem os direitos do art. 18 através do profissional ou da organização que emitiu o laudo, que é o controlador desses dados. O LaudoRápido mantém canal próprio de privacidade e aceita solicitações encaminhadas pelo controlador, sempre com confirmação de identidade do solicitante. O canal é o mesmo indicado na seção "Controlador e canal de contato".*

> **Cookies — "Mecanismos utilizados" (substitui `conteudo.ts:219-227`)**
>
> *`sessao`: cookie essencial de autenticação do usuário, validade de 7 dias, HttpOnly, SameSite=Lax e Secure em produção.*
> *`oauth`: cookie essencial do fluxo de autenticação, validade de 10 minutos, HttpOnly, SameSite=Lax e Secure em produção.*
> *`sessao_admin`: cookie de sessão do painel administrativo, HttpOnly, SameSite=Strict, encerrado ao fechar o navegador. Armazena apenas o fator de autenticação e identificadores técnicos; não contém senhas.*
> *`admin_pendente` e `admin_oauth_google`/`admin_oauth_github`: cookies temporários do processo de autenticação do painel administrativo, validade de 15 minutos, apagados ao concluir ou cancelar o acesso.*
> *`laudo-rapido:preferencias:v1`: entrada em localStorage com tema, idioma, movimento, sincronização automática e tamanho de texto.*
> *`laudo-rapido:fila-acoes:v1`: entrada em localStorage que guarda, enquanto o aparelho estiver sem conexão, o conteúdo das visitas ainda não sincronizadas. Contém dados pessoais do laudo e fica no aparelho até a sincronização ou a limpeza manual.*
> *`laudo-rapido:tutorial:v1`: entrada em localStorage que registra se o tutorial inicial já foi visto.*
> *`laudo-rapido-offline`: banco IndexedDB com rascunhos, fotos, assinaturas e tokens de entrega pendentes, incluindo o token do link público de entrega do laudo.*
> *Cache do service worker: o site guarda apenas arquivos estáticos e a tela de modo offline no cache do navegador. Nenhum laudo, link de entrega ou resposta de API é armazenado em cache.*

> **Cookies — "Analytics e rastreadores" (substitui `conteudo.ts:229-235`)**
>
> *O plano Gratuito exibe anúncios próprios do LaudoRápido, servidos pelo nosso domínio, sem cookies publicitários, sem pixel, sem perfilamento e sem rastreadores de terceiros. **Os anúncios nunca aparecem no laudo, no PDF, no link público de entrega ou no fluxo de assinatura.** Não há analytics de terceiros.*
> *Medimos apenas a exibição e o clique de cada anúncio, associando o evento à organização que o exibiu. Não registramos endereço IP nem identificadores de navegador além dos necessários para segurança. Retemos esses eventos por até 12 meses.*
> *A detecção de bloqueador de anúncios usa um elemento temporário na página, sem cookie e sem identificação do usuário.*
> *Quando um anúncio direciona para um site externo, o clique leva você para fora do LaudoRápido; aquele site tem sua própria política de cookies, que não controlamos.*
> *Se adotarmos uma rede de anúncios de terceiros, passaremos a exigir consentimento prévio, a informar os operadores, as finalidades e os dados involved, e a oferecer rejeição e retirada do consentimento, conforme orienta a ANPD.*

> **Termos — "Responsabilidades do usuário" (complementar `src/lib/legal/conteudo.ts:154-158`)**
>
> *O profissional habilitado responsável pela emissão é o único responsável pela licitude da coleta e pela base legal de cada dado do laudo, inclusive dados sensíveis; pela autenticidade do registro profissional informado; pela emissão do documento nos termos exigidos pelo respectivo conselho profissional, que pode ser diferente do documento gerado pelo LaudoRápido; pela guarda dos documentos conforme a legislação setorial aplicável; e pela verificação da identidade e do consentimento do titular, quando necessário. O LaudoRápido fornece a ferramenta de registro e de entrega: não confere habilitação profissional nem conformidade setorial, e não emite documento oficial.*

---

## 8. Decisões que permanecem com o dono (não resolvidas por este documento)

1. **AdSense: ativa ou não.** Se ativo, exige reescrita da Política de Cookies, revisão da CSP, e atenção ao conflito com o plano Vercel Hobby (uso comercial) e à identificação de pessoa jurídica do controlador (`conteudo.ts:27` diz "pessoa física, sem CNPJ informado"). Se inativo, remover `public/ads.txt` e o teste correspondente.
2. **Vercel: Pro ou Hobby.** Continua pendente desde 23/11 (`docs/compliance/01-transferencia-internacional.md:113`). Enquanto Hobby, o DPA publicado não cobre o plano e há conflito com uso comercial. Enquanto pendente, a tabela de transferência deve marcar "sem DPA aplicável no plano atual".
3. **Supabase: região e mecanismo.** O caminho sem e-mail é criar projeto em `sa-east-1` (`docs/compliance/05-caminhos-sem-email.md:11-31`), o que elimina a transferência internacional do banco. Decisão de execução.
4. **Região do bucket R2.** Uma tela no painel; sem isso, a coluna "país" da tabela de transferência fica vazia para mídia — que é o dado mais sensível do conjunto.
5. **Papel do LaudoRápido em dado de saúde: operador, controlador ou ambos.** Este documento recomenda a redação de operador com instrução documentada (art. 39) e **não substitui parecer** sobre o caso concreto, em especial para profissional liberal sem organização.
6. **Modelo de contrato com a organização contratante** quando há dado sensível: precisa de cláusulas de operador (suboperadores, finalidade, segurança, eliminação, auditoria, dever de assistência em incidente).
7. **Prazo de retenção residual de laudos** após o encerramento da conta. A sugestão da seção 4.3 usa 90 dias como marcador; é decisão de negócio, não de técnica.

---

## 9. Evidências principais consultadas

| Tema | Arquivo:linha |
|---|---|
| Texto legal público (privacidade, termos, cookies) | `src/lib/legal/conteudo.ts:13-258` |
| Cookies admin | `src/lib/admin/token.ts:24-27`; `src/lib/admin/sessao.ts:19,98,108`; `src/middleware.ts:49-54,75-77` |
| localStorage não declarado | `src/lib/fila/acoes.ts:15,53-62`; `src/components/TutorialPrimeiroUso.tsx:7` |
| IndexedDB e stores | `src/lib/offline/db.ts:17-24,40-57` |
| Cache do service worker | `public/sw.js:12-14,21-26,69-76,92-105` |
| Medição de anúncios | `src/app/api/v1/anuncios/evento/route.ts:17,44-49`; `src/lib/db/schema.ts:443-487` |
| Anúncio first-party | `src/components/AnuncioPlanoGratuito.tsx:54-57,90-104,144-169`; `src/lib/saas/planos.ts:149-186` |
| `ads.txt` | `public/ads.txt:1`; `tests/ads-txt.test.ts:9`; `docs/operacao-producao.md:76` |
| CSP e cabeçalhos | `next.config.ts:10-36` |
| Link público de entrega | `src/lib/visita/service.ts:93-104`; `src/lib/visita/publico.ts:19-31`; `src/app/(publico)/o/[token]/page.tsx:12-41`; `src/components/EntregaPublica.tsx:20-23` |
| Link de modelo | `src/app/m/[token]/page.tsx:17-51`; `src/app/api/v1/modelos/importar/[token]/route.ts:27-53` |
| Mídia no R2 | `src/lib/storage/client.ts:74-80,110-159,285-296,298-324,369,379` |
| Modelo de dados | `src/lib/db/schema.ts:17-22,30-56,119-132,134-218,243-278,332-368,443-487,490-565` |
| Relatos e feedback | `src/app/(app)/feedback/acoes.ts:57-115`; `src/lib/relatos/email.ts:10-15,110-176` |
| Logs admin | `src/lib/admin/store-db.ts:47-110`; `src/lib/admin/ip.ts:45-75`; `src/lib/admin/eventos.ts:22-49` |
| Exclusão e exportação | `src/app/api/v1/conta/exclusao/route.ts:90-223`; `src/app/api/v1/conta/exportar/route.ts:95-145`; `src/components/ContaExclusao.tsx:202-220` |
| OAuth | `src/lib/auth/google.ts`; `src/lib/auth/github.ts:15-107`; `src/lib/auth/conta.ts:271-451`; `src/lib/auth/cookie.ts:19-88` |
| Rate limit e expurgo | `src/lib/auth/rate-limit.ts:31-80`; `src/lib/auth/tokens.ts:58-73,142-186` |
| Modelos de Saúde | `src/lib/modelos/prontos-saude.ts:1-185`; `src/lib/modelos/tipos.ts:1-241` |
| Geração do PDF | `src/lib/pdf/laudo.tsx:107-185`; `src/lib/pdf/preparar-midia.ts` |
| Alertas por e-mail | `src/lib/visita/alertas.ts:15-47`; `src/lib/email/despachar.ts:23-58` |
| Dossiê de conformidade | `docs/compliance/README.md`; `01-`, `02-`, `03-`, `04-`, `05-`; `docs/compliance/assinados/2026-11-22-declaracao-pequeno-porte.md` |
| Histórico de commits | `git log -- src/lib/legal/conteudo.ts` (último: `f112ffd`); `git log -- docs/compliance` (último: `6222106`) |

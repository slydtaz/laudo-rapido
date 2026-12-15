# Análise jurídica técnica — Direito do Consumidor, planos, anúncios e bloqueadores

**Data:** 15/12/2026
**Produto:** LaudoRápido (PWA de laudos de visita técnica) — `laudo-rapido-pr40`
**Escopo desta rodada:** tela `/planos` bloqueada ("Planos pagos chegando em breve"), anúncios first-party + AdSense/`ads.txt`, nova regra de plano Gratuito (2 laudos/dia, apenas modelos pré-definidos) e popup planejado que bloqueia o uso quando detecta adblock.
**Natureza do documento:** documento técnico de apoio, produzido por engenharia a partir do código-fonte. **Não é parecer de advogado, não substitui análise de advogado inscrito na OAB e não constitui consultoria jurídica.** Onde o risco é relevante, recomenda-se validação por advogado e, quando houver cobrança, por advogado com atuação em Direito do Consumidor/SaaS.

---

## 0. Sumário executivo

| # | Tema | Veredito | Risco |
|---|---|---|---|
| 1 | "Visitas ilimitadas" publicado na home | **Inconsistência já viva.** A home pública exibe hoje, no card do plano Gratuito, "Visitas ilimitadas". A regra nova torna isso falso → publicidade enganosa por omissão/veracidade (CDC arts. 6º III, 30, 31, 37 §1º/§3º). | **Alto** |
| 2 | Preços de referência + CTA que não contrata | A home pública mostra Pro "R$ 29,90/mês" e Equipe "R$ 79,90/mês" com CTA **"Começar grátis" → `/registro`** em todos os cards. O usuário não consegue contratar o plano cujo preço viu. | **Alto** |
| 3 | Popup de adblock bloqueando o uso | **Não recomendado.** Trata-se de condicionar a prestação do serviço à compra de outro serviço (CDC art. 39, I) e de método comercial coercitivo (art. 6º IV, art. 39 IV), com dano concreto e previsível (art. 6º VI). O detector é heurístico e tem falso-positivo provável. Existe alternativa **oficialmente autorizada pelo próprio AdSense** que faz exatamente o que a empresa quer, sem bloquear nada. | **Alto** |
| 4 | AdSense × Política de Cookies | A política afirma que **não há** rede de terceiros, cookies publicitários nem perfilamento (fato hoje). Publicar `ads.txt` do AdSense e servir AdSense torna essas afirmações falsas e gera exposição LGPD (art. 11). O `ads.txt` já está no ar — a inconsistência documental já existe. | **Alto** |
| 5 | Limite de 2 laudos/dia | **Defensável**, desde de disclosure prévio e inequívoco. O CDC art. 39, I só veda limites quantitativos *sem justa causa*; um free tier com limite é justificável. O risco é de **forma**, não de substância: limite não informado, ou não aplicado uniformemente (caminho offline/sync ignora o limite). | **Alto se implementado sem disclosure** |
| 6 | Restrição de modelos no Gratuito | Cabe e é usual, mas exige: gate **server-side** (o projeto já tem doutrina própria nesse sentido), mensagem clara, e **não** degradação retroativa de modelos e laudos já existentes. | **Médio** |
| 7 | "Assinar" sem checkout | Hoje o Termo diz "nenhuma cobrança é feita". O risco é o **vazamento de utilidade**: o site já anuncia preços e já direciona para "assinar" sem meio de contratação. Quando a cobrança ligar, faltam requisitos do art. 49, art. 42-A e art. 51. | **Médio** |
| 8 | Termos/Privacidade/Cookies desatualizados | 17 ajustes concretos priorizados na Seção 7, com arquivo:linha. 8 deles são **Alto** e vários são pré-requisito de outras mudanças (não dá para servir AdSense antes de reescrever Cookies). | **Alto** |

**Recomendação de uma linha:** o caminho de menor risco não é "popup que bloqueia + limite surpresa + AdSense sem consentimento". É **informar os limites antes do uso**, manter o aviso de adblock **não bloqueante** (como já está, e como o design aprovado determina), e **reescrever Cookies/Termos antes** de ativar AdSense e antes de desbloquear `/planos`.

---

## 1. Método e limites desta análise

- **O que foi feito:** leitura integral dos arquivos citados no pedido, mais: `src/lib/saas/assinatura.ts`, `src/lib/saas/anuncios.ts`, `src/lib/anuncios/detector.ts`, `src/components/HomeApresentativa.tsx` (a vitrine pública, não citada no pedido e essencial), `src/app/api/v1/plano/route.ts`, `src/app/api/v1/modelos/route.ts`, `src/app/api/v1/visitas/route.ts`, `src/app/api/v1/visitas/sync/route.ts`, `src/lib/visita/service.ts`, `src/lib/i18n/textos/ptbr.ts` (e en/es/fr/de), `src/app/globals.css`, `docs/superpowers/specs/2026-12-10-saas-planos-anuncios-design.md`, `docs/operacao-producao.md`, `public/ads.txt`.
- **O que NÃO foi feito:** nenhuma alteração em código-fonte ou em outros documentos, conforme instruído. Nenhuma verificação em ambiente de produção, painel do AdSense ou banco de dados. Não foi auditado o comportamento real de renderização das telas.
- **Fontes normativas:** texto compilado do CDC (Planalto, `l8078compilado.htm`) e do Marco Civil da Internet (Planalto, `l12965.htm`), consultados em 15/12/2026; políticas públicas do Google AdSense (AdSense Program policies e Ad placement policies) e o help "Ad blocking recovery".
- **Limite desta análise:** ela é estratégica para produto e engenharia; não substitui a leitura da documentação por advogado, nem substitui revisão de termos de gateway de pagamento.

---

## 2. Estado factual verificado no código (base de todas as conclusões)

### 2.1 Catálogo de planos e preços

`src/lib/saas/planos.ts:20-56` — `CATALOGO_PLANOS` com quatro planos e `precoNumero`:

| id | nome | preço | `precoNumero` | `semPeriodo` |
|---|---|---|---|---|
| `gratuito` | Gratuito | R$ 0 | `0` | sim |
| `pro` | Pro | R$ 29,90 | `29.9` | não (exibe "/ mês") |
| `equipe` | Equipe | R$ 79,90 | `79.9` | não (exibe "/ mês") |
| `empresas` | Enterprise | Sob consulta | `null` | sim |

`src/lib/saas/planos.ts:149-186` — `PLANO_RECURSOS`. Destaques que importam para esta análise:

- `gratuito`: `anuncios: true`, `retencaoAuditoriaDias: 7` (`planos.ts:150-158`).
- `empresas`: `sso: true`, `api: true`, `marcaPropria: true` (`planos.ts:177-185`) — **mas o comentário do próprio código (`planos.ts:143-148`) admite que Enterprise "ainda não entrega SSO/API/marca própria nesta versão"**. Ou seja: a API de plano afirma ao cliente que ele tem direitos que não existem.

`src/lib/saas/assinatura.ts:73-105` — `resolverPlano()`: contrato cancelado, inadimplente, período vencido ou trial vencido caem para Gratuito. `src/app/api/v1/plano/route.ts:16-27` expõe `plano.id`, `status`, `recursos`, `assentos`, `periodoFim` — nunca `gateway`, `preco_centavos` nem observações (boa prática).

### 2.2 A tela `/planos` está bloqueada

`src/app/(app)/planos/page.tsx:10-12` (comentário do código): *"A contratação de planos pagos ainda não está disponível. A tela fica bloqueada por um card informativo, sem preços, checkout ou pedido de plano."*
`src/app/(app)/planos/page.tsx:30-45` renderiza apenas o selo "Em breve", o texto `planosEmBreveTexto` e um link "Voltar ao início". **Não há tabela de planos, não há preços, não há lista de recursos do Gratuito.**

### 2.3 A vitrine pública (home) — e aqui está o problema

`src/components/HomeApresentativa.tsx:92-101` deriva a vitrine de `CATALOGO_PLANOS`. `HomeApresentativa.tsx:371-421` renderiza a seção `#planos` com, **para cada um dos quatro planos**:

- preço real (`HomeApresentativa.tsx:400-403`): Pro "R$ 29,90" + "/ mês", Equipe "R$ 79,90" + "/ mês", Enterprise "Sob consulta";
- lista de recursos (`HomeApresentativa.tsx:404-413`), tirada de `ptBR[plano.itens]` — para o Gratuito, **`"Visitas ilimitadas;Fotos e assinatura;Laudo em PDF;Sincronização offline;Histórico no aparelho"`** (`src/lib/i18n/textos/ptbr.ts:340`);
- CTA **"Começar grátis" → `/registro`** em **todos** os cards (`HomeApresentativa.tsx:414-416`), inclusive Pro e Equipe.

A home mitigate com duas notas: `HomeApresentativa.tsx:378-381` ("Os planos pagos estão em preparação e serão adicionados em breve") e a nota `HomeApresentativa.tsx:384-389` ("Apenas o plano Gratuito está disponível por enquanto..."). E o FAQ `HomeApresentativa.tsx:147-151` responde "Os planos são cobrados?" com "os valores exibidos são apenas de referência".

### 2.4 Anúncios

`src/components/AnuncioPlanoGratuito.tsx:58-172` — slot first-party. Rótulo "Publicidade" (`ptbr.ts:362`; `globals.css:6861`), o que atende CDC art. 36 (identificação fácil e imediata como publicidade). O CTA padrão (`AnuncioPlanoGratuito.tsx:17-43`) aponta para **`/planos`**.

`src/components/AnuncioPlanoGratuito.tsx:115-124` — quando o bloqueador é detectado, o slot troca o anúncio por um bloco "Anúncios bloqueados" + CTA "Conheça o Pro" (→ `/planos`). **O app continua utilizável.** O texto (`ptbr.ts:365`) diz: *"O bloqueador os ocultou, mas o app continua funcionando normalmente."*

`src/lib/anuncios/detector.ts:26-44` — detecção por isca cosmética (`.adsbox .ad-banner .pub_300x250 ...`), espera 180 ms e verifica `offsetHeight/offsetWidth`, `display`, `visibility`, `opacity`. `detector.ts:10-20` — **`baitFoiBloqueado(null) === true`**: se o elemento sumiu (algumas extensões removem nós desconhecidos do DOM), o resultado é "bloqueado" com certeza.

### 2.5 `ads.txt` e AdSense

`public/ads.txt:1` → `google.com, pub-1903855512494155, DIRECT, f08c47fec0942fa0`.
`docs/operacao-producao.md:28` e `:76` tratam a publicação do `ads.txt` do AdSense como parte do smoke pós-deploy e do procedimento de produção ("confirmar a aprovação do site no painel do AdSense"). Ou seja: **o `ads.txt` já está publicado e o projeto já se declarou pronto para o AdSense**, enquanto `docs/superpowers/specs/2026-12-10-saas-planos-anuncios-design.md:185` lista "Anúncios de terceiros, AdSense, pixels ou retargeting" como **não-objetivo** e `src/lib/legal/conteudo.ts:231` afirma que não há cookies publicitários nem perfilamento.

### 2.6 O design aprovado e os não-objetivos que esta rodada reverte

`docs/superpowers/specs/2026-12-10-saas-planos-anuncios-design.md`:

- `:99-110` (§ 2.6 Detecção de adblock) — "Se bloqueado: o app continua funcionando; o slot mostra um aviso curto e um link para `/planos`; o usuário pode fechar o aviso naquela página; **nenhum modal, overlay ou bloqueio de conteúdo**."
- `:182-188` (§ 5 Não-objetivos) — "Bloquear acesso por adblock" e "Limitar visitas do plano Gratuito".

As duas mudanças planejadas **revertem explicitamente não-objetivos já aprovados**. Isso não é, por si só, ilegal — mas significa que a rodada precisa tratar a reversão como mudança de premissa, com revisão do design e dos textos, não como detalhe de implementação.

### 2.7 Pontos onde o limite teria de ser aplicado (e onde hoje não há nada)

- `src/lib/visita/service.ts:79-110` `criarVisita()` — insere `visitas`; `onConflictDoNothing` em `(empresaId, clientId)` (`:105-107`), ou seja, inserção idempotente.
- `src/app/api/v1/visitas/route.ts:15-48` — `POST /api/v1/visitas`.
- `src/app/api/v1/visitas/sync/route.ts:90-134` — `POST /api/v1/visitas/sync`; **aceita lotes de 1 a 20 visitas** (`sync/route.ts:107-112`) e chama `sincronizarLote` (`sync/route.ts:116`).
- `src/app/api/v1/modelos/route.ts:31-69` — `POST /api/v1/modelos`: hoje **não há nenhum gate de plano**; só checa papel (`leitor` é bloqueado, `:37-43`).
- `src/lib/saas/planos.ts:123-139` — `RecursoPlano` não tem `modelosPersonalizados` nem qualquer limite quantitativo; `PLANO_RECURSOS` é hoje puramente booleano. **Não existe a estrutura para expressar "2 laudos/dia"** — precisa ser criada.

### 2.8 Textos que hoje contradizem a regra nova

| Chave | Onde | Texto atual | Conflito |
|---|---|---|---|
| `planoGratuitoItens` | `ptbr.ts:340` (+ en/es/fr/de equivalentes, ex. `en.ts:342`, `es.ts:342`, `fr.ts:342`, `de.ts:342`) | "Visitas ilimitadas;…" | **Contradiz o limite de 2/dia — e é exibido publicamente na home hoje** |
| `planosFaq1R` | `ptbr.ts:346` (+ equivalentes) | "Sim. O plano Gratuito não tem prazo nem **limite de visitas**." | Idem |
| `anuncioPadraoInicioCorpo` | `ptbr.ts:368` (+ `en.ts:370`, `es.ts:370`…) | "Conheça o Pro e trabalhe sem anúncios. **Seus laudos continuam ilimitados.**" | Idem |
| `anuncioBloqueadoTexto` | `ptbr.ts:365` | "…o app continua funcionando normalmente." | Contradiz o popup planejado |

**Observação de estilo:** os quatro idiomas (pt-BR, en, es, fr, de) carregam as mesmas afirmações. A correção precisa ser feita nos cinco dicionários, senão a inconsistência vira internacional.

### 2.9 A lista de "promessas proibidas" tem duas falhas relevantes

`src/lib/saas/planos.ts:72-94` (`PROMESSAS_PROIBIDAS`) filtra textos de vitrine que o admin tenta sobrescrever via Configurações → Textos (`src/app/(app)/configuracoes/page.tsx:106-129, 173`).

1. **Não bloqueia "ilimitad\*".** A lista contém `'usuários ilimitados'`, `'unlimited users'`, mas **não** `ilimitadas`, `ilimitados`, `unlimited`, `ilimitée`, `unbegrenzt`. Ou seja: o admin pode reintroduzir "Visitas ilimitadas" na vitrine do plano Gratuito e o filtro **deixa passar**. É a máquina que permite que a mentira volte.
2. **Bloqueia `'modelos personalizados'` (`planos.ts:86`)**, que é exatamente o novo diferencial dos planos pagos. Se a restrição de modelos virar benefício pago, a lista precisa ser reescrita — hoje ela impede dizer a verdade sobre o plano pago.
3. `SIGLAS_PROIBIDAS` (`planos.ts:96`) bloqueia `\b(api|sla)\b` — e `PLANO_RECURSOS.empresas` já promete `api: true` (`planos.ts:179`). Menos grave, mas é a mesma incoerência entre *blocklist* e *entitlements*.

---

## 3. Item 1 — Transparência de oferta e publicidade

### 3.1 Fundamentos de direito mobilizados

- **CDC art. 6º, III** — direito à "informação adequada e clara sobre os diferentes produtos e serviços, com especificação correta de quantidade, características, composição, qualidade, tributos incidentes e **preço**".
- **CDC art. 6º, IV** — proteção contra publicidade enganosa e abusiva, métodos comerciais coercitivos e práticas abusivas no fornecimento.
- **CDC art. 30** — "Toda informação ou publicidade, suficientemente precisa, veiculada por qualquer forma ou meio de comunicação com relação a produtos e serviços **oferecidos ou apresentados**, obriga o fornecedor que a fizer veicular ou dela se utilizar e **integra o contrato** que vier a ser celebrado."
- **CDC art. 31** — a oferta deve assegurar informações "corretas, claras, precisas, ostensivas e em língua portuguesa sobre suas características, qualidades, quantidade, composição, **preço**, garantia, prazos de validade e origem".
- **CDC art. 37, §1º** — publicidade enganosa é a que, "**inteira ou parcialmente falsa**, ou, por qualquer outro modo, **mesmo por omissão**, capaz de induzir em erro o consumidor a respeito da natureza, características, qualidade, quantidade, propriedades, origem, **preço** e quaisquer outros dados".
- **CDC art. 37, §3º** — "a publicidade é enganosa por omissão quando deixar de informar sobre **dado essencial** do produto ou serviço".
- **CDC art. 38** — "o ônus da prova da veracidade e correção da informação ou comunicação publicitária cabe a **quem a patrocina**". Ou seja: quem decide publicar o preço e a lista de recursos é quem responde pela veracidade. Aqui, a **LaudoRápido**.

### 3.2 O que está errado hoje (e não é hipotético)

**(a) "Visitas ilimitadas" está no ar, agora.** O card do plano Gratuito na home pública mostra "Visitas ilimitadas" (`HomeApresentativa.tsx:99` + `ptbr.ts:340`). No momento em que o limite de 2/dia for implantado, esse texto se torna falso — e o CDC art. 30 faz com que **a informação publicada integre o contrato**. Um consumidor que se cadastrou vendo "Visitas ilimitadas" tem, no plano do art. 30, uma pretensão de que o serviço foi oferecido com esse atributo. Consequência prática: o consumidor que fatura 5 laudos/dia e é barrado tem, no mínimo, um argumento de erro (art. 35) e de publicidade enganosa (art. 37).

**Não é "texto de FAQ"**: é o card de produto da página pública de venda. É o pior lugar possível para a inconsistência.

**(b) Preço visível + CTA que não contrata.** Pro "R$ 29,90/mês" e Equipe "R$ 79,90/mês" (`ptbr.ts:331-332`, renderizado em `HomeApresentativa.tsx:400-403`) com CTA "Começar grátis" → `/registro` (`HomeApresentativa.tsx:414-416`). O consumidor vê um preço, tenta comprar e cai num cadastro gratuito. Não há checkout, não há waitlist, não há contato. Isso é:

- **art. 31** — a apresentação do serviço não assegura informação clara sobre o preço porque o preço exibido não corresponde a nenhuma oferta contratável;
- **art. 37 §1º** — publicidade que, pela combinação preço+CTA, induz em erro sobre a natureza e a origem do preço;
- **art. 30 + art. 35** — se a oferta for capturada, o fornecedor fica vinculado à referência exibida.

A nota "valores apenas de referência" (`HomeApresentativa.tsx:150`) e a nota visual (`HomeApresentativa.tsx:384-389`) reduzem o risco, mas **não o eliminam**: a nota está fora do card, em corpo menor, e vem *depois* do preço no fluxo visual. O CDC exige informação **ostensiva** (art. 31); um disclaimer miúdo não é ostensivo.

**(c) "Em breve" como unsubstanciado.** `ptbr.ts:356` ("Estamos trabalhando nos planos pagos — volte em breve"), `ptbr.ts:359` e `page.tsx:36`. "Em breve" sem prazo é promessa não cumprida em aberto. Risco baixo isoladamente, mas **acumulativo**: se o consumidor se cadastrar em novembro esperando o Pro em dezembro e o Pro não vem, a soma "preço publicado + promessa de disponibilidade" forma um conjunto que o art. 37 §1º tipifica como publicidade enganosa por indução a erro quanto à origem/preço do serviço.

**(d) O CTA de anúncio leva a uma beco sem saída.** `AnuncioPlanoGratuito.tsx:121-123` ("Conheça o Pro" → `/planos`) e `AnuncioPlanoGratuito.tsx:25/38` (anúncios padrão → `/planos`) levam a `page.tsx:30-45`, que é um card "Planos pagos chegando em breve" **sem checkout**. Ou seja: o anúncio convida a comprar algo que não pode ser comprado. No modelo novo (popup), a instrução "assine o plano pago" terá o **mesmo** destino. Isso é publicidade de oferta inexistente.

### 3.3 O que precisa mudar (recomendações)

**R1.1 — Corrigir a verdade da oferta antes de mudar o produto.** Order of operations:
1. Reescrever `planoGratuitoItens` (5 idiomas) para listar os limites reais: "Até 2 laudos por dia", "Modelos pré-definidos", "Com anúncios", "Retenção de auditoria: 7 dias".
2. Reescrever `planosFaq1R` (5 idiomas): "Sim. O plano Gratuito permite até 2 laudos por dia, com modelos pré-definidos e anúncios. Não há cobrança."
3. Reescrever `anuncioPadraoInicioCorpo` (5 idiomas): remover "Seus laudos continuam ilimitados".
4. Atualizar `PROMESSAS_PROIBIDAS` (`planos.ts:72-94`) para barrar `ilimitad*`/`unlimited`/`illimité*`/`unbegrenzt*` — **senão o admin reintroduz a mentira**.
5. Fazer o mesmo para `HomeApresentativa.tsx:92-101`, que deriva do catálogo — a correção no dicionário resolve os dois lugares de uma vez.

**R1.2 — Tratar os cards de planos pagos.** Opções, em ordem de preferência:
- **(a)** CTA próprio por plano: Pro/Equipe → "Avisar quando liberar" (waitlist com e-mail); Gratuito → "Começar grátis"; Enterprise → "Falar com a gente". Preço mantido, mas com selo "Referência — indisponível hoje" **dentro** do card.
- **(b)** Remover o preço dos cards pagos e trocar por "Em breve" — mais conservador, perde a intenção de captura de lead.
- **(c)** Manter como está — **não recomendado**: é a opção que expõe o art. 31/37.
Em qualquer opção: a nota "apenas de referência" sobe para o **mesmo nível visual do preço**, dentro do card.

**R1.3 — `/planos` precisa ser a página que informa os limites.** Hoje ela não mostra nada sobre o Gratuito além do nome (`page.tsx:37-41`). Quando for desbloqueada, precisa exibir: os limites do Gratuito (2/dia, modelos pré-definidos, anúncios, retenção 7 dias), o que muda nos pagos, e **o que acontece com o que já foi criado**. É a página que o usuário consulta para saber onde está — deixá-la vazia de informação é omissão (art. 37 §3º).

**R1.4 — disclosure do limite ANTES do uso, em quatro lugares.** Ver item 3 (Seção 5) — a parte mais importante deste documento.

---

## 4. Item 2 — Licitude e riscos do bloqueio de acesso por adblock

### 4.1 O que a lei **não** diz (para não ser injusto com a decisão)

- O CDC **não** proíbe, em dispositivo algum, medidas anti-adblock. Não existe artigo "é proibido detectar bloqueador".
- O plano Gratuito é gratuito: não há cobrança a restituir nem inadimplemento de obrigação principal. Um usuário que bloqueia anúncios **não lesa** a LaudoRápido em termos de seed (ele apenas deixa de gerar receita). Não há, aqui, a figura do "consumidor inadimplente".
- Não há, por enquanto, dinheiro em jogo: o `ads.txt` está publicado, mas a monetização AdSense não está described no código; e a line de produto é free-tier.

Ou seja: a pergunta "é legal?" tem resposta "depende de como é feito". A pergunta útil é "qual implementação gera menos exposição".

### 4.2 O que a lei **diz** (riscos concretos)

**(a) CDC art. 39, I — a hipótese mais forte contra o popup.**
> "É vedado ao fornecedor de produtos ou serviços, dentre outras práticas abusivas: **I** — condicionar o fornecimento de produto ou de serviço ao fornecimento de outro produto ou serviço, bem como, sem justa causa, a limites quantitativos;"

O popup planejado impõe exatamente a primeira hipótese: **para usar o serviço, o consumidor precisa (a) desligar o bloqueador ou (b) comprar outro serviço** (plano Pro). "Condicionar o fornecimento de um serviço ao fornecimento de outro serviço" é literalmente a conduta descrita. Há atenuantes (o plano gratuito não é "outro produto" vendido; é um nível do mesmo serviço), mas a forma do enquadramento é a pior possível. Se o popup disser "desligue o bloqueador **ou** assine o plano pago", aalteernativa escolhida pelo fornecedor é a venda — o que agrava.

**(b) CDC art. 6º, IV + art. 39, IV — coerção e Exploração da fraqueza.**
> art. 6º, IV: proteção contra "publicidade enganosa e abusiva, **métodos comerciais coercitivos** ou desleais".
> art. 39, IV: "prevalecer-se da fraqueza ou ignorância do consumidor... **para impingir-lhe seus produtos ou serviços**".

O popup é um **método comercial coercitivo** por construção: a escolha do consumidor é entre ceder uma ferramenta de privacidade ou pagar. Coerção não exigethreat; basta a eliminação de uma alternativa. E o usuário-alvo — técnico em campo, com pressa, diante do cliente — é precisamente o "consumidor vulnerável" que o art. 39 IV protege.

**(c) CDC art. 6º, VI — dano patrimonial concreto e previsível.**
> "a efetiva prevenção e reparação de danos patrimoniais e morais".

Este é o argumento mais concreto de todos. O que o popup bloqueia não é um game: é **a criação do laudo e a entrega do PDF ao cliente final**. O técnico está diante do cliente, com o celular, com prazo. Se o popup trava o fluxo, o dano é: visita perdida, cliente insatisfeito, custo de retorno, e — em laudos de vistoria predial — atraso de entrega de um documento com valor operacional. Tudo isso é **previsível** (o fornecedor sabe que o usuário está em campo) e **evitável** (basta não bloquear). Um dano previsível, evitável e produzido em massa é o pior perfil para o art. 6º VI.

**(d) Marco Civil da Internet — art. 7º, I, XI, XII e XIII.**
> I — "inviolabilidade da intimidade e da vida privada".
> XI — "publicidade e clareza de eventuais **políticas de uso** dos provedores de conexão à internet e de aplicações de internet".
> XII — "acessibilidade, consideradas as características físico-motoras, perceptivas, sensoriais, intelectuais e mentais do usuário".
> XIII — "aplicação das normas de proteção e defesa do consumidor nas relações de consumo realizadas na internet".

Três pontos:
- **XI** — obrigatoriedade de que a política sobre adblock seja **clara e pública** (não pode ser surprise em runtime).
- **XII + CDC art. 6º parágrafo único** (informação acessível à pessoa com deficiência) — um modal que impede sair e não tem rota alternativa é falha de acessibilidade. Se o técnico tem baixa visão, usa leitor de tela, ou tem motor limited, e o modal não prevê `aria-modal`/foco alternativo, o app fica inutilizável para ele.
- **XIII** — confirma a aplicação integral do CDC às relações online; não há "zona cinza" de internet.

Sobre **neutralidade de rede** (art. 9º, §3º do Marco Civil): ela se aplica a quem presta **conexão, transmissão, comutação ou roteamento** — não a aplicações de internet. A LaudoRápido é provedor de aplicação, então **não está diretamente vinculada** ao art. 9º §3º. Registro isso explicitamente porque é um erro frequente de analysis, e porque o argumento é usado contra apps, embora não se aplique.

**(e) LGPD / privacidade — o desenho do pedido ao usuário.**
Pedir ao consumidor que **desligue a ferramenta que protege a privacidade dele** é um pedido para que ele reduza a proteção de dados pessoais — em um produto cujo controlador é pessoa física e cuja política de privacidade é uma das mais enxutas do projeto (`conteudo.ts:19-129`, com encarregado não nomeado: `conteudo.ts:28`). Combinado com art. 37 §2 do CDC ("capaz de induzir o consumidor a se comportar de forma prejudicial"), a redação "desligue o bloqueador" é o ativo mais inflamável de toda a rodada.

**(f) A técnica de detecção é heurística e o custo do falso-positivo é assimétrico.**
`src/lib/anuncios/detector.ts:10-20`:
- `baitFoiBloqueado(null) === true` → se a extensão remover o nó, o veredito é "bloqueado" **com certeza**. Extensões que limpam DOM desconhecido existem.
- `detector.ts:13` — `offsetHeight === 0 || offsetWidth === 0` → o elemento pode ter dimensão zero por CSS do próprio app, por zoom, por `prefers-reduced-motion`, ou por um modo de bloqueio que hide em vez de remover.
- `detector.ts:15-19` — `display:none`, `visibility:hidden`, `opacity:0` → bloqueadores "estéticos" por padrão, mas também browsers com proteção Tracking forte (Firefox ETP em modo "strict", Safari) e filtros corporativos de DNS que aplicam regras cosméticas.
- `detector.ts:26-29` — só roda no cliente; o usuário em modo privado estrito ou com JS reduzido pode ter resultado diferente.

O detector erra nos dois sentidos (falso-positivo e falso-negativo), mas **só o falso-positivo tem consequência**: barrar um técnico legítimo no meio da visita. Um sistema de detecção imperfeito **não deve** ser gatilho de bloqueio de função essencial. Quem decide se o usuário "realmente bloqueou" não é o fornecedor — e o ônus da prova (CDC art. 38, por analogia) é de quem usa a detecção para justificar a privação.

**(g) O popup também é um problema técnico de produto (PWA offline-first).**
Os Termos (`conteudo.ts:145`) descrevem o serviço como "modo offline-first, sincronização quando há conexão". Um popup que bloqueia precisa funcionar em PWA instalado, em modo offline, com fila pendente (`src/lib/offline/queue.ts`) — e `/planos` (destino do CTA) depende de `/api/v1/plano` (`usePlano.ts:26`), que falha offline. Um popup que trava o app e manda o usuário para uma tela que não carrega sem rede é pior que o problema que ele tenta resolver.

### 4.3 O caminho que o próprio AdSense já oficializa (recomendação principal)

O Google AdSense oferece, no próprio painel, o recurso **"Ad blocking recovery"**, com a opção **"Custom choice"**, cuja descrição oficial é:

> "you might ask users to either allow ads **or subscribe to your site**, where subscribing to your site is the custom choice." (AdSense Help, *Create an ad blocking recovery message*)

Ou seja: **exatamente o que a LaudoRápido quer fazer — "permita os anúncios ou assine o plano" — já é um fluxo sancionado pelo anunciante**, implementado via `googlefc.controlledMessagingFunction` (Funding Choices unified API), com mensagem **não modal**, exibida **apenas** a quem tem bloqueador/script-blocker instalado, e com a escolha do usuário.

Consequências práticas:

1. **É mais barato e mais rápido** do que escrever um popup próprio: não exige detector, não exige heurística, não cria falso-positivo, e é invisível para quem não bloqueia.
2. **É compatível com a política do anunciante.** As políticas do AdSense vedam: código do AdSense em pop-ups; ads em janelas que não sejam iniciadas por interação do usuário; "pop-ups or pop-unders that interfere with site navigation"; e "Ads interfering" (ads que "severely interfere with consumption of content" ou que ocupam "a dead end screen where the user is not able to exit the screen without clicking the ad"). Um modal que bloqueia o app é, na prática, a forma que essas políticas proíbem para inventário — mesmo que o modal não carregue anúncio. A área do "Custom choice" é justamente onde o Google posiciona esse tipo de mensagem.
3. **É a mensagem que o AdSense permite exibir**, não a que a empresa inventaria.

**Recomendação R2.1:** usar o Ad blocking recovery do AdSense com **Custom choice = "assinar o plano Pro"**, e manter a implementação própria de detector apenas (i) para o aviso não-bloqueante dentro do slot e (ii) como métrica. **Não bloquear função essencial em nenhum cenário.**

### 4.4 Escala de risco das alternativas (do menos ao mais arriscado)

| # | Implementação | Risco | Parecer |
|---|---|---|---|
| A | Manter o estado atual: aviso não-bloqueante dentro do slot, com CTA "Conheça o Pro" → `/planos` (desde que `/planos` deixe de ser beco sem saída) | **Baixo** | **Recomendado** — é o que o design aprovado determina (`spec:110`) |
| B | Ad blocking recovery do AdSense + Custom choice ("permitir anúncios ou assinar o Pro") | **Baixo** | **Recomendado** se o objetivo for monetizar e forçar upgrade |
| C | Banner não-modal, dispensível, com CTA informativo, frequência limitada (1× por sessão), **nunca** nas telas de visita/PDF/assinatura/entrega | **Médio-baixo** | Aceitável |
| D | Modal que bloqueia a navegação do app, com saída óbvia e não repetitivo | **Alto** | Evitar |
| E | Modal que bloqueia a **função essencial** (criar laudo, gerar PDF, entregar), exigindo "desligar o bloqueador" ou "assinar" | **Muito alto** | **Não implementar** |

### 4.5 Se, ainda assim, um modal for decidido (redação e requisitos mínimos)

**Redação — o que NÃO fazer e o que fazer:**

❌ Ruim — atualiza o que foi descrito como "imposição":
> "Para continuar usando o LaudoRápido, desligue o bloqueador de anúncios ou assine um plano pago."

Problemas: (i) é condição ("para continuar usando"); (ii) a primeira alternativa é **exigir que o usuário reduza a própria privacidade**; (iii) a segunda é venda casada; (iv) não há informação prévia; (v) não há alternativa neutra.

✅ Aceitável — informativa, não condicional:
> "Notamos que um bloqueador de anúncios está ativo. O plano Gratuito é mantido por anúncios; o plano Pro remove anúncios e amplia limites. **O app continua funcionando normalmente** — seus laudos, PDFs e entregas não são afetados."
> [Ver planos] [Entendi, continuar]

**Requisitos mínimos se houver modal:**
1. **Nunca bloquear a função essencial.** Criar visita, gerar PDF, assinar, entregar link e a fila offline funcionam sempre.
2. **Fechável, com foco visível, `role="dialog"`, `aria-modal` correto, `Esc` fecha** e devolve o foco ao elemento de origem — o padrão já existe no projeto (`src/app/(app)/visitas/page.tsx:144-194`).
3. **Uma vez por sessão**, no máximo; e **nunca** sobre visita em andamento, PDF, assinatura ou entrega.
4. **Sem ultimato**: não pode conter "ou assine o plano" como par obrigatório; pode conter "Conheça os planos" como informação.
5. **Informação prévia**: o Termo deve declarar, antes, que o serviço é gratuito e mantenedor por anúncios e que **o usuário não é obrigado a desligar bloqueadores**; se o app jamais vai bloquear, diga isso — e é o que a opção A da Seção 4.4 permite.
6. **Fallback offline**: se o modal depende de `/api/v1/plano`, ele não pode impedir o trabalho offline.
7. **Fallback de erro do detector**: se a detecção falhar (timeout, elemento ausente), o comportamento **padrão** é o de não-bloqueio.

### 4.6 Posicionamento do produto (o argumento comercial, que também é o jurídico)

Um técnico de vistoria usa bloqueador por padrão. O objetivo do popup é converter usuário bloqueador em **pagante** — mas o custo real é converter usuário-blockador em **usuário que não volta**, além de queimar a marca num público pequeno e muito vocal. O *Custom choice* do AdSense entrega a mesma conversão (oferecer upgrade no momento em que o usuário bloqueia) **sem** o custo de reputação e sem o risco jurídico. Não há cenário em que o modal bloqueio seja superior.

---

## 5. Item 3 — Limite de 2 laudos/dia e restrição de modelos no plano Gratuito

### 5.1 O enquadramento: art. 39, I, segunda hipótese

> "…bem como, **sem justa causa**, a limites quantitativos".

O dispositivo legal é preciso: um limite quantitativo **é** lícito se tiver **justa causa**. Um plano gratuito mantido por publicidade, cujas restrições remuneram a operação, tem justificativa comercial legítima. A posição defensável não é "não podemos limitar"; é:

> "Limitar é legítimo, **desde que** o limite (i) seja informado antes do uso, (ii) seja razoável e objetivo, (iii) seja aplicado uniformemente, (iv) não degrade retroativamente o que já foi entregue, e (v) não impeça o acesso aos dados do próprio consumidor."

### 5.2 Os cinco requisitos e como o código se posiciona hoje

**(i) Informação antes do uso.** Hoje: **inexistente**. Nenhum artefato do projeto informa "2 laudos/dia". Consequências:
- **CDC art. 37 §3º** — omissão de dado essencial (o limite muda a natureza e o preço do serviço);
- **CDC art. 6º, III e art. 31** — a oferta precisa ser clara, precisa e ostensiva;
- **CDC art. 46** — contrato não obriga o consumidor sem conhecimento prévio do conteúdo;
- **CDC art. 54 §4º** — cláusula que limita direito do consumidor deve ser escrita **em destaque**, de modo a permitir compreensão imediata e fácil.

O aviso precisa aparecer em **três lugares**, todos **antes** do primeiro laudo:
1. **Tela de cadastro (`/registro`)** — checkbox ou cláusula destacada: "O plano Gratuito permite até 2 laudos por dia, com modelos pré-definidos, e exibe anúncios. Sem cartão. Sem cobrança."
2. **Termos de Uso** — seção nova e destacada (ver Seção 7).
3. **Na própria tela de nova visita** — contador permanente ("1 de 2 laudos hoje · renova às 00:00") e, ao atingir o limite, uma mensagem que **diz o que fazer** (não "erro").

**(ii) Razoabilidade e objetividade.** "2 por dia" é objetivo, mas precisa ser auditável pelo consumidor. Defina e publique:
- **o que conta** (rascunho local? visita sincronizada? PDF gerado? visita em rascunho no IndexedDB?);
- **quem é o contador** (por usuário ou por organização — e isso muda a equidade de tratamento para equipes; a organização é o tenant, `acesso.empresaId`, então "por organização" é o mais simples e o mais coerente com o modelo de dados);
- **quando reseta** (00:00 no fuso do servidor? fuso do usuário? às 24h do servidor?);
- **o que acontece ao usuário que já criou 3 laudos hoje** quando a regra entra em vigor (recomendação: **não cortar retroativamente**; a regra vale para novas criações a partir da vigência).

**(iii) Aplicação uniforme.** Isto é o requisito que **hoje está tecnicamente furado**:
- `src/app/api/v1/visitas/sync/route.ts:107-112` aceita **lotes de até 20 visitas** por requisição. Se o limite for aplicado apenas em `criarVisita` (`src/lib/visita/service.ts:79-110`) via `POST /api/v1/visitas`, a fila offline **contorna o limite** — o usuário em campo sincroniza 20 laudos de uma vez e estoura 2/dia.
- Consequência jurídica: **o limite anunciado não é o limite real** → disparity entre oferta e serviço (CDC art. 20 para serviços, por analogia; art. 37 §1º quanto à veracidade da informação) e, pior, tratamento desigual entre usuários (quem tem 4G paga o limite; quem está em zona rural, não).
- O contador precisa ser **atômico** e **idempotente**: `criarVisita` usa `onConflictDoNothing` em `(empresaId, clientId)` (`visita/service.ts:105-107`), ou seja, uma reentrega não deve consumir cota.
- O caminho do **rascunho offline** (`src/lib/offline/queue.ts`, `src/lib/storage/client.ts`) precisa mostrar a cota restante **offline**, senão o técnico descobre o bloqueio em campo.

**(iv) Não degradar retroativamente.** Este é um requisito **absoluto** e o mais fácil de errar:
- Laudos já criados continuam acessíveis, com PDF (`src/app/(app)/visitas/page.tsx`, `historicoBaixar` / `historicoAbrir` em `ptbr.ts:387-388`) e link de entrega;
- Modelos personalizados **já criados** continuam editáveis e utilizáveis pelo menos enquanto a conta for Gratuita (o corte deve valer para **criar novos**);
- Ao **cortar** o acesso a um recurso (ex.: sumir com "criar modelo"), a UI deve dizer exatamente isso e apontar o upgrade;
- Não pode haver "expiração" retroativa de dados (ver 5.4).

Fundamento: CDC art. 20 e art. 35 (o fornecedor que recusa cumprir a oferta — aqui: o serviço prometido como "ilimitado" — habilita o consumidor a exigir o cumprimento forçado, serviço equivalente ou rescisão com restituição), e art. 51, IV e XIII (nulidade de cláusulas que coloquem o consumidor em desvantagem exagerada ou autorizem modificação unilateral do contrato).

**(v) Não impedir acesso aos próprios dados.** Mesmo com limite atingido, o usuário tem direito a: **ler, baixar o PDF, copiar o link de entrega, exportar e excluir** — art. 18 da LGPD (portabilidade e exclusão), CDC art. 6º VII (acesso aos órgãos judiciários é diferente, mas o acesso ao próprio conteúdo é requisito de não-barreira) e CDC art. 20 (o serviço já foi prestado; reter o resultado depois de a prestação ter sido feita é abuso). O estado de limite **não pode** virar estado de "conta suspensa".

### 5.3 A restrição de "apenas modelos pré-definidos"

- O gate tem que ser **server-side**. `src/app/api/v1/modelos/route.ts:31-69` hoje não verifica plano — precisa chamar `obterPlanoEfetivo(acesso.empresaId)` (`src/lib/saas/assinatura.ts:107-109`) e recusar com 403 + payload de entitlement, seguindo a doutrina já escrita no próprio projeto: *"o cliente nunca decide sozinho se tem direito a um recurso pago"* (`planos.ts:130-134`).
- Precisa existir o direito correspondente em `RecursoPlano`/`EntitlementsPlano` (`planos.ts:123-139`) — hoje são só booleanos. Sugestão de modelagem: `modelosPersonalizados: boolean` e `limiteLaudosDia: number | null` (2 no Gratuito, `null` = ilimitado nos pagos). Com `limiteLaudosDia: null` nos pagos, a "promessa" de ilimitado nos planos pagos é **verdadeira** e pode ser divulgada com segurança.
- **Importação por link `/m/:token`** (`src/app/api/v1/modelos/importar/[token]/route.ts`) copia um modelo de outra organização. Se a cópia for bloqueada no Gratuito, isso conflita com `conteudo.ts:164` ("outra conta visualize a estrutura do modelo e **salve uma cópia** na própria organização"). Ou o import passa (é cópia de estrutura, não criação de modelo próprio), ou o Termo tem de mudar. **Decisão precisa ser tomada e documentada.**
- **Proibições de texto (contradição a resolver):** `planos.ts:86` impede anunciar "modelos personalizados" — que é exatamente o novo benefício pago. E `planos.ts:89` impede "suporte prioritário", embora `PLANO_RECURSOS.equipe.suporte === 'prioritario'` (`planos.ts:173`). A blocklist e os entitlements precisam ser reescritos juntos, senão a vitrine mente sobre o que é pago **e** não pode dizer o que é pago.

### 5.4 Tratamento dos laudos já criados, PDF, exclusão e exportação

Estado atual (verificado): o histórico (`src/app/(app)/visitas/page.tsx`) lista laudos com busca, link público e PDF (`ptbr.ts:374-395`); a exclusão/exportação está em **Minha conta > Excluir conta** (`ptbr.ts`, `conteudo.ts:94`; `src/app/api/v1/conta/exclusao/route.ts`); a retenção declarada é "enquanto a conta estiver ativa ou até pedido de exclusão" (`conteudo.ts:85`).

**Regras para o limite (não negociáveis):**

1. **Nenhum laudo existente é apagado, degradado ou bloqueado** pela introdução do limite.
2. **PDFs e links de entrega** de laudos existentes permanecem válidos e baixáveis.
3. **A retenção por plano** (`retencaoAuditoriaDias`: 7 / 30 / 90 / 365 em `planos.ts:157,164,174,183`) **não pode encurtar** o prazo de guarda de laudos já emitidos sem processo e aviso. Se a auditoria de 7 dias é uma retenção separada da visita, isso precisa ser **dizido** (ver Seção 7).
4. **Exportação e exclusão** continuam funcionando, **inclusive com o limite atingido**. Um usuário no fim da cota que precisa exportar os dados não pode ser impedido.
5. Se o usuário **cancela** um plano pago e volta ao Gratuito: os laudos e modelos já criados **permanecem**. O que muda é a **capacidade de criar novos** laudos/modelos. Isso é o mínimo para não configurar art. 51, XI (cancelamento só pelo fornecedor) e XIII.

### 5.5 Se o limite for cobrado depois (passar a cobrar)

Se em algum momento o Gratuito for estritamente inferior **e** o usuário for "convocado" a pagar por algo que antes era gratuito:

- **Não há problema** em cobrar pelo que sempre foi pago (nunca foi gratuito).
- **Há problema** em: (i) cobrar pelo que foi anunciado como gratuito/"ilimitado" e depois limitado sem aviso — isso é art. 30 + art. 37 §1º + art. 35 (o consumidor pode exigir o cumprimento forçado do que foi ofertado); (ii) **retroatividade** — art. 6º V (modificação de cláusulas que estabeleçam prestações desproporcionais) e art. 51, XIII (modificação unilateral do conteúdo do contrato).
- **Protocolo mínimo:** (a) aviso prévio e destacado com antecedência (≥ 30 dias) para o usuário existente; (b) a possibilidade de **manter o plano pago** ou **migrar** com período de carência sem custo; (c) **sem cobrança retroativa** do período em que o serviço foi gratuito; (d) documentos de migração que reflitam os limites reais.
- **Arrependimento (CDC art. 49):** nasce da contratação fora do estabelecimento comercial. Ver Seção 6.

### 5.6 O que a UI precisa fazer (e o que não precisa)

**Fazer:**
- Contador visível e honesto: "1 de 2 laudos hoje" + "renova às 00:00";
- Aviso **antes** de iniciar a 3ª visita do dia, com link para planos (e para a lista de espera, se for o caso);
- Mensagem de limite que **explica o motivo e o próximo passo** ("Você atingiu 2 laudos hoje no plano Gratuito. O plano Pro permite laudos ilimitados. Seus laudos anteriores continuam disponíveis em Histórico.") — e que **não apaga nada**;
- O contador refletido **offline** (cache local), com a ressalva de reconciliação;
- No `/planos` (quando desbloqueado), a tabela de limites do Gratuito.

**Não fazer:**
- Não bloquear o botão "Salvar"/"Sincronizar" sem explicar;
- Não apagar rascunhos pendentes;
- Não bloquear download de PDF nem o link de entrega;
- Não fazer o limite "surpreender" no primeiro laudo do dia seguinte sem counter visible.

---

## 6. Item 4 — Assinatura futura e planos pagos

### 6.1 Estado atual versus menções a "assinar"

**Estado atual:** não há checkout. `src/app/(app)/planos/page.tsx:10-12` e `:30-45` bloqueiam a tela. `src/lib/legal/conteudo.ts:192` — "Nenhuma cobrança é feita nesta versão." `conteudo.ts:193` — "Se houver cobrança no futuro, os valores, a periodicidade e as condições serão apresentados antes da contratação, sem alteração retroativa destes termos."

**Menções a assinar hoje:**
- `HomeApresentativa.tsx:400-416` — preço + CTA "Começar grátis" para Pro/Equipe;
- `ptbr.ts:339` — "Mais escolhido" (ribbon no card do Pro, `HomeApresentativa.tsx:397`);
- `ptbr.ts:368` / `ptbr.ts:371` — anúncios de upgrade ("Conheça o Pro", "Ver o Enterprise");
- `ptbr.ts:353-354` — chaves mortas `planosCtaSolicitar` / `planosCtaAssunto` ("Solicitar este plano"), resíduo de um fluxo por e-mail;
- `src/lib/saas/planos.ts:31-32` — `precoNumero: 29.9 / 79.9` já materializado "para a futura cobrança" (comentário em `planos.ts:11`);
- `src/lib/db/schema.ts` — `planos_empresa` já prevê `gateway_cliente_id`, `gateway_assinatura_id`, `preco_centavos`, `trial_ate`, `periodo_fim` (ver `spec:125-134`).

**O vazamento de utilidade que isso produz:** o consumidor vê preço, vê "Mais escolhido", é chamado a assinar por anúncios, e **não encontra meio de assinar**. Cada um desses elementos, isoladamente, é-publicidade de oferta inexistente; o conjunto é o que o art. 37 §1º tipifica como capaz de induzir em erro. O risco não é de sanção hoje (não há cobrança), é de **dívida de boa-fé**: quando a cobrança for ativada, os mesmos textos que já rodam (e que já rodam há meses em cache do navegador e em material impresso) terão sido lidos por usuários que se formaram na expectativa errada.

**Obrigação formal (art. 30):** a informação veiculada integra o contrato. Logo, o preço publicado hoje e o preço cobrado depois precisam ser compatíveis, ou a alteração precisa ser comunicada com destaque.

### 6.2 Riscos quando a cobrança for ativada

| Tema | Requisito | Situação atual | Risco |
|---|---|---|---|
| **Arrependimento (art. 49)** | 7 dias a contar da assinatura ou do ato de recebimento, com devolução **imediata e monetariamente atualizada** (parágrafo único) | Não há nada | **Alto** se ignorado |
| **Informação prévia (arts. 6º III, 31, 52)** | Preço em reais, periodicidade, forma de pagamento, total, renovação, cancelamento | `planos.ts` tem preço e período; falta o resto | **Alto** |
| **Identificação do fornecedor na cobrança (art. 42-A)** | Nome, endereço e **CPF ou CNPJ** do fornecedor em todo documento de cobrança | `conteudo.ts:27` — "pessoa física, **sem CNPJ informado**"; `conteudo.ts:28` — "Não há endereço postal informado" | **Alto** — art. 42-A éliteral e o Termo hoje admite a lacuna |
| **Renovação automática / negative option** | Consentimento destacado; **sem carência** em mensalidade; cancelamento sem ônus e sem barreira (art. 51 XVIII; art. 51 XI —XI é o cancelamento só pelo fornecedor, que é nulo) | Não modelado | **Alto** |
| **Comprovação de consentimento (art. 39 VI e art. 46)** | Registro do aceite, com data, versão dos Termos e preço aceito | `planos_empresa` não tem colunas para isso | **Médio** |
| **Reembolso/ressarcimento (art. 35, 42 parágrafo único)** | Devolução em dobro de indébito | Não aplicável ainda | **Baixo** |
| **LGPD** | Dados de pagamento treated como dados pessoais; base legal; info no `docs/compliance` | `conteudo.ts:69-74` não lista gateway de pagamento | **Médio** |
| **Vício / não entrega (art. 20)** | Se o Pro for vendido com SSO/API/marca própria que não existem, isso é vício de qualidade | `planos.ts:143-148` admite que Enterprise não entrega SSO/API/marca própria, **mas `PLANO_RECURSOS.empresas` retorna `sso: true, api: true, marcaPropria: true`** (`planos.ts:177-185`) | **Alto** se algum cliente receber `empresas` |

**Sobre o art. 49:** a contratação de SaaS pela Internet é contrato **fora do estabelecimento comercial** (art. 49: contratação fora do estabelecimento comercial), e a jurisprudência e a doutrina majoritárias tratam o direito de arrependimento como aplicável ao online. A postura prudente: **honrar 7 dias**. Como o serviço é digital e de entrega imediata, o que se devolve é o valor proporcional — e o art. 49 parágrafo único exige devolução "de imediato, monetariamente atualizada". Recomendo um termo de consentimento que registre o aceite em documento específico (não em checkbox genérico), com data/hora e versão.

**Sobre o plano Enterprise:** achado sério. `PLANO_RECURSOS.empresas` declara direitos que o próprio comentário do código diz não existirem. Se algum cliente for movido para `empresas` (o `resolverPlano` aceita qualquer `planoId` válido vindo do banco, `assinatura.ts:76`), a API vai informar SSO, API e marca própria ativos. Isso é **vício de qualidade** (CDC art. 20: serviço que não entrega o que foi ofertado) e publicidade enganosa retroativa (art. 37 §1º, com ônus de prova do fornecedor — art. 38). **O `ads.txt` e o card "Enterprise" da home (`ptbr.ts:371`: "com SSO e auditoria sob contrato") já anunciam esses recursos.** O conserto mínimo: `PLANO_RECURSOS.empresas` deve refletir o que existe, e `empresas` só pode ser atribuído depois de implementado.

### 6.3 Checklist de "go-live" de cobrança (para quando chegar)

1. Checkout real no `/planos` (não mais card bloqueado) com preço, periodicidade, forma de pagamento, total, pró-rata e cupom — em português, ostensivo (arts. 6º III, 31, 52).
2. Tela de confirmação com **resumo do que muda** (limites, anúncios, recursos) e aceite específico de versão dos Termos.
3. **Arrependimento de 7 dias** com botão visível no e-mail de confirmação e na área "Minha assinatura"; cancelamento com reembolso proporcional e automático.
4. **Renovação**: aviso prévio por e-mail antes da cobrança, cancelamento em 2 cliques, sem carência (art. 51 XVIII), sem taxa de cancelamento.
5. **Comprovante/fatura** com nome, endereço e CPF/CNPJ (art. 42-A) — resolver a lacuna de `conteudo.ts:27-28` antes.
6. **Estado "inadimplente"** com período de tolerância antes de rebaixar ao Gratuito — e **sem** degradar dados: o que muda é o que pode ser *criado*, não o que pode ser *lido*.
7. **Deleção do plano** e **exportação** sempre disponíveis (art. 18 LGPD; art. 51 XI).
8. Termos, Privacidade e Cookies **vigentes e revisados** antes do go-live (Seção 7) — o documento legal é parte da oferta (art. 30).
9. `PLANO_RECURSOS` coerente com o que existe; `PLANO_RECURSOS.empresas.sso/api/marcaPropria` = `false` até implementados.
10. Registro do consentimento: `planos_empresa` precisa de colunas para `termos_versao`, `aceito_em`, `preco_centavos`, `origem: gateway` (o último já existe).

---

## 7. Item 5 — Ajustes concretos recomendados nos textos legais

Todos os arquivos de texto legal estão em **`src/lib/legal/conteudo.ts`** (única fonte; renderizados por `src/app/(publico)/documentos/DocumentosLegais.tsx:22-90`). Referências `arquivo:linha`.

### 7.1 Termos de Uso — `src/lib/legal/conteudo.ts:131-204`

| # | Pri. | Local | Ajuste | Fundamento |
|---|---|---|---|---|
| T1 | **Alto** | nova seção após `:146` (depois de "Descrição do serviço") — título **"Planos, limites e recursos"** | Texto único, em destaque, descrevendo: plano Gratuito = até **2 laudos por dia**, **apenas modelos pré-definidos**, **exibe anúncios**, retenção de auditoria de 7 dias; planos pagos = sem anúncios, laudos ilimitados, modelos personalizados; **o limite não afeta laudos, PDFs e links já criados**; **o que acontece ao atingir o limite**; **como occur o upgrade**; **quando o contador reseta**. | arts. 6º III, 31, 37 §3º, 46, 54 §4º |
| T2 | **Alto** | `:189-194` ("Cobrança") | Substituir por: estado atual (sem cobrança) + condições para cobrança futura (valores, periodicidade, forma de pagamento, **arrependimento de 7 dias com devolução imediata**, **renovação com aviso prévio**, **cancelamento sem carência**, **proibição de cobrança retroativa**) + os limites do Gratuito passam a valer **prospectivamente**, com aviso prévio. | arts. 30, 49, 51 XI/XVIII, 52 |
| T3 | **Alto** | `:175-180` ("Limitações") | Incluir os limites do plano Gratuito (2/dia; modelos pré-definidos; anúncios) e declarar que a limitação **não se aplica retroativamente** a laudos já emitidos. | arts. 20, 35, 51 IV/XIII |
| T4 | **Médio** | `:136-140` ("Aceite e quem contrata") | Acrescentar: (i) o aceite é **oneroso** (assinatura) ou **gratuito** (cadastro) — são contratos diferentes; (ii) para o cadastro gratuito, aceite **específico e destacado** dos limites do plano Gratuito; (iii) **cláusula de versioning**: alterações relevantes destes termos são comunicadas por e-mail com antecedência e vigoram a partir de data futura. | arts. 46, 54 §4º, 51 XIII |
| T5 | **Médio** | nova seção após `:166` ("Modelos personalizados e compartilhamento") | Declarar que a **criação/edição de modelos personalizados depende do plano**; que modelos **já criados permanecem** no plano Gratuito; o que ocorre com o **import por link `/m/:token`** no Gratuito (permitido ou não — precisa estar escrito, porque hoje o Termo promete "salve uma cópia"); que templates prontos são estruturas administrativas (já está em `:165` — manter). | arts. 30, 31, 37 §1º |
| T6 | **Médio** | nova seção — **"Anúncios e bloqueadores"** | Declarar: o plano Gratuito é mantido por publicidade; **o usuário não é obrigado a desligar bloqueadores de anúncios**; o **acesso às funções essenciais não é condicionado** a qualquer configuração do navegador; **o app funciona integralmente** sem anúncios e sem alteração de laudos; onde os anúncios aparecem (fora do laudo, do PDF e da entrega). | arts. 6º IV, 39 I/IV, Marco Civil art. 7º I/XI/XII/XIII |
| T7 | **Médio** | `:182-187` ("Suspensão e encerramento") | Acrescentar: (i) a suspensão por falta de pagamento **não suspende o acesso aos dados** — o usuário continua lendo, baixando PDF, exportando e excluindo; (ii) o que muda no rebaixamento para o Gratuito é **a criação**, não a leitura; (iii) **notificação prévia** antes de qualquer suspensão de conta por inadimplência. | arts. 18 LGPD, 51 XI, 20 |
| T8 | **Baixo** | `:196-201` ("Lei aplicável e direitos") | Mencionar expressamente o **CDC** (arts. 6º, 30-38, 46-54) e os canais de reclamação (Procon, Senacon, CONDECON, JEC); clarifying que o foro escolhido não afasta a competência do JEC para relações de consumo. | arts. 47, 51 §4º, 65 |
| T9 | **Baixo** | nova seção — **"Identificação e contato"** | Nome, **CPF** (ou CNPJ, se abrir), endereço, e-mail, e **canal de cancelamento e suporte** — preparing o terreno para o art. 42-A. | art. 42-A |

### 7.2 Política de Privacidade — `src/lib/legal/conteudo.ts:19-129`

| # | Pri. | Local | Ajuste | Fundamento |
|---|---|---|---|---|
| P1 | **Alto** | `:69-74` ("Compartilhamento e operadores") | Se o AdSense entrar: **Google AdSense / Google** passa a ser operador, recebendo IP, user agent, identificadores de cookie e dados de anúncios, para publicidade. A afirmação atual — "Não vendemos dados pessoais e não os compartilhamos para publicidade ou perfilamento" (`:72`) — **deixa de ser verdadeira** e precisa ser reescrita com a descrição do fluxo. | LGPD arts. 5º VI/VII, 11; CDC art. 31 |
| P2 | **Alto** | `:53-59` ("Bases legais") | O parágrafo "Consentimento apenas se houver uso futuro que dependa dele; nenhum uso atual de dados de terceiros depende de banner de consentimento" (`:58`) **é promessa pública**. Se houver AdSense, o consentimento passa a ser **presente e destacado** (LGPD art. 11 §1º), com botão "rejeitar" e retirada fácil. Atualizar o texto **antes** de veicular qualquer tag de terceiros. | LGPD arts. 8º §5º, 11 §1º/§2º |
| P3 | **Alto** | nova seção — **"Publicidade e consentimento"** | Quais cookies/identificadores, quem é o operador, finalidade, base legal, prazo de retenção, como retirar o consentimento, link de opt-out e, se houver, a possibilidade de anúncios não personalizados. | LGPD art. 11; CDC arts. 31, 36 |
| P4 | **Médio** | `:81-87` ("Retenção dos dados") | Declarar a **retenção por plano** (auditoria: 7 / 30 / 90 / 365 dias — `planos.ts:157,164,174,183`) e que a introdução de limite **não encurta** a guarda de laudos já emitidos. Também usar este espaço para atacar a fraqueza já assumida em `:86` ("Não existe hoje rotina automática de expurgo"). | art. 18 LGPD; CDC art. 6º III |
| P5 | **Médio** | `:97-103` ("Uso condicional do serviço") | Currently diz "O tratamento desses dados é condição para usar o serviço" — com o limite de 2/dia e o gate de modelos, **o tratamento deixa de ser a única condição** (passa a haver também limite e plano). Reescrever a seção para refletir as condições reais (conta, limite diário, plano, templates). | LGPD art. 7º; CDC art. 31 |
| P6 | **Médio** | `:89-95` ("Direitos do titular") | Acrescentar: o direito de acesso, portabilidade e exclusão **continua disponível mesmo com limite de laudos atingido**; e que a exportação inclui laudos, PDFs e modelos. | art. 18 LGPD; CDC art. 6º VI |
| P7 | **Baixo** | `:76-79` ("Transferência internacional") | Se o AdSense entrar, detalhar os fluxos transfronteiriços e o mecanismo (Res. ANPD 19/2024). | Res. ANPD 19/2024 |

### 7.3 Política de Cookies — `src/lib/legal/conteudo.ts:206-257`

| # | Pri. | Local | Ajuste | Fundamento |
|---|---|---|---|---|
| C1 | **Alto** | `:228-234` ("Analytics e rastreadores") | Este é o parágrafo que **mente** no dia em que o AdSense entrar. Reescrever: identificar **Google AdSense** como operador, descrever cookies/identificadores do Google (nomes), finalidade (exibição e medição de anúncios, personalização), retenção, e o fato de que **anúncios podem ser personalizados**. Preservar o que está correto: rótulo "Publicidade" (CDC art. 36), ausência de ads no laudo/PDF/entrega, detecção de bloqueador sem cookie (`:232`). | LGPD art. 11; CDC arts. 31, 36 |
| C2 | **Alto** | `:218-225` ("Mecanismos utilizados") | Listar os mecanismos do Google e o cookie de consentimento, com validade e finalidade. hoje a lista é apresentada como "todos os mecanismos usados" (`:215`) — a frase é categórica e fica falsa. | LGPD art. 11; CDC art. 31 |
| C3 | **Alto** | `:236-240` ("Regra para uso futuro") | "Se entrar qualquer cookie não essencial, rede de anúncios de terceiros... passaremos a exigir opt-in granular, botão de rejeitar tudo..." — é **promessa pública**. Se o AdSense entra nesta rodada, o texto tem que sair do futuro para o presente **e** a implementação precisa existir **antes** do texto. | LGPD arts. 8º §5º, 11 |
| C4 | **Médio** | `:242-247` ("Como limpar os dados locais") | Incluir: como retirar o consentimento de publicidade (e o efeito: anúncios deixam de ser personalizados/servidos), e o que acontece com os dados pendentes no `laudo-rapido-offline`. | LGPD art. 8º §5º, 18 |
| C5 | **Médio** | nova seção — **"Banner de consentimento"** | Se existir: base legal do banner (consentimento), o que ele grava, onde fica o botão "rejeitar tudo" e a equalização de destaque entre aceitar/rejeitar (ANPD). | LGPD art. 11; Guia ANPD de cookies |
| C6 | **Baixo** | `:232` | Manter e **expandir**: declarar expressamente que a detecção de bloqueador é **local, efêmera, sem cookie e sem identificador**, e que o resultado não é transmitido ao servidor. Se algum dia for enviado (para métrica), isso muda a base legal e precisa de LGPD. | LGPD arts. 6º/7º |

### 7.4 Textos de interface (não são "documentos legais", mas são publicidade)

| # | Pri. | Local | Ajuste |
|---|---|---|---|
| U1 | **Alto** | `src/lib/i18n/textos/ptbr.ts:340` + en/es/fr/de equivalentes | `planoGratuitoItens`: trocar "Visitas ilimitadas" por "Até 2 laudos por dia;Modelos pré-definidos;Fotos e assinatura;Laudo em PDF;Sincronização offline;Anúncios". **É exibido na home pública hoje.** |
| U2 | **Alto** | `src/lib/i18n/textos/ptbr.ts:346` + equivalentes | `planosFaq1R`: "Sim. O plano Gratuito permite até 2 laudos por dia, com modelos pré-definidos. Não há prazo e não há cobrança." |
| U3 | **Alto** | `src/lib/i18n/textos/ptbr.ts:368` + `en.ts:370`, `es.ts:370`, `fr.ts:370`, `de.ts:370` | `anuncioPadraoInicioCorpo`: remover "Seus laudos continuam ilimitados." |
| U4 | **Alto** | `src/lib/i18n/textos/ptbr.ts:365` | `anuncioBloqueadoTexto`: se o aviso não-bloqueante for mantido (recomendação A/B), o texto segue válido. Se o popup entrar, este texto **vira falso** — e é o texto que está na tela hoje. |
| U5 | **Médio** | `src/lib/i18n/textos/ptbr.ts:357-361` | `planosEmBreve*`: acrescentar **o que muda no Gratuito** (2/dia, modelos pré-definidos) e **como será avisado** quem já usa. Hoje o texto é neutro demais para quem está losing algo. |
| U6 | **Médio** | `src/components/HomeApresentativa.tsx:414-416` | CTA por plano: Pro/Equipe → "Avisar quando liberar" (waitlist); Gratuito → "Começar grátis"; Enterprise → "Falar com a gente". |
| U7 | **Médio** | `src/components/HomeApresentativa.tsx:384-389` | Mover/repetir a nota "valores de referência" **dentro do card**, no mesmo peso visual do preço. |
| U8 | **Baixo** | `src/lib/i18n/textos/ptbr.ts:353-354` | `planosCtaSolicitar`/`planosCtaAssunto`: chaves mortas de um fluxo por e-mail. Se o waitlist for por e-mail, reativar de forma coerente; senão, remover para não deixar Promessa de "solicitar este plano" sem canal. |

### 7.5 Achados de código fora do escopo, mas com impacto jurídico imediato

| # | Pri. | Local | Achado | Impacto |
|---|---|---|---|---|
| X1 | **Alto** | `src/lib/saas/planos.ts:72-94` | `PROMESSAS_PROIBIDAS` **não bloqueia `ilimitad*`/`unlimited`/`illimité*`/`unbegrenzt*`** | O admin pode reintroduzir "Visitas ilimitadas" na vitrine do plano Gratuito. A blocklist existe justamente para impedir isso (comentário em `planos.ts:68-71`). |
| X2 | **Médio** | `src/lib/saas/planos.ts:86` e `:89` vs `:173` | A blocklist proíbe "modelos personalizados" e "suporte prioritário", mas `PLANO_RECURSOS.equipe.suporte = 'prioritario'` e o novo benefício pago é justamente o modelo personalizado | Vitrine não pode dizer o que é pago; entitlements dizem coisas não entregues |
| X3 | **Alto** | `src/lib/saas/planos.ts:177-185` vs `:143-148` | `PLANO_RECURSOS.empresas` retorna `sso/api/marcaPropria = true` para um plano que o próprio código diz não entregar esses recursos | Vício de qualidade (CDC art. 20) + publicidade enganosa (art. 37 §1º) se algum cliente receber `empresas` |
| X4 | **Alto** | `src/app/api/v1/visitas/sync/route.ts:107-112` | Lote de até 20 visitas sem limite | O limite de 2/dia seria contornado pela fila offline |
| X5 | **Médio** | `src/app/api/v1/modelos/route.ts:31-69` | Sem gate de plano na criação de modelo | Gate server-side ausente (a doutrina do projeto exige: `planos.ts:130-134`) |
| X6 | **Médio** | `src/lib/saas/planos.ts:123-139` | `EntitlementsPlano` é booleano; não há como expressar "2 por dia" | Necessário criar `limiteLaudosDia` e `modelosPersonalizados` |
| X7 | **Alto** | `src/lib/legal/conteudo.ts:27-28` vs CDC art. 42-A | Controlador "pessoa física, sem CNPJ informado" e "sem endereço postal informado" | Art. 42-A exige nome, endereço e CPF/CNPJ em **todo documento de cobrança**. Bloqueante para o go-live de cobrança |
| X8 | **Médio** | `docs/superpowers/specs/2026-12-10-saas-planos-anuncios-anuncios-design.md:182-188` | Os três não-objetivos ("bloquear acesso por adblock", "limitar visitas do Gratuito", "AdSense") são revertidos nesta rodada | A reversão precisa de decisão registrada de design, não de implementação silenciosa |
| X9 | **Baixo** | `src/lib/legal/conteudo.ts:13` | `VIGENCIA = '15/12/2026'` — ao alterar qualquer um dos três documentos, a vigência **precisa** mudar, e a data antiga precisa ficar acessível para quem cite a versão anterior | CDC art. 30 (a versão anterior integra o contrato) |

---

## 8. Recomendações consolidadas (ordenadas)

**Fazer antes de qualquer mudança visível:**

1. **U1–U4** — corrigir os 5 dicionários: "Visitas ilimitadas", "sem limite de visitas", "laudos continuam ilimitados". É o item com o menor esforço e o maior dano evitado: enquanto isso existir, a home está publicando uma afirmação que a regra nova torna falsa.
2. **X1** — fechar a brecha de `ilimitad*` em `PROMESSAS_PROIBIDAS`.
3. **X3** — `PLANO_RECURSOS.empresas` coerente com o que existe (ou bloquear a atribuição de `empresas`).

**Fazer junto com a implementação do limite:**

4. **T1, T3, T5** + tela de cadastro com cláusula destacada + contador visível (offline) + mensagem de limite explicativa.
5. **X4, X5, X6** — enforcement server-side nos **dois** caminhos (direto e sync), com contador atômico e idempotente; direito novo em `EntitlementsPlano`.
6. **Decisão sobre `/m/:token`** (import) e sobre **granularidade** (usuário × organização) — registradas nos Termos (T5).

**Sobre o popup (item 2):**

7. **R2.1** — implementar o **Ad blocking recovery do AdSense com "Custom choice"** (assinar o Pro), que é a via oficialmente sancionada, e **manter** o aviso não-bloqueante atual (`AnuncioPlanoGratuito.tsx:115-124`).
8. Se, ainda assim, houver popup: **nunca** bloquear criar visita / gerar PDF / assinar / entregar / fila offline; fechamento por `Esc`; sem "ou assine"; **uma vez** por sessão; e o Termo declara que o usuário **não é obrigado** a desligar bloqueadores (T6).
9. **T6** — seção "Anúncios e bloqueadores" nos Termos: é a informação prévia que o Marco Civil art. 7º XI exige e é a que blinda o art. 39 I/IV.

**Sobre o AdSense:**

10. **P1, P2, P3, C1, C2, C3** — reescrever Privacidade e Cookies **antes** de veicular a tag. Um cookie de terceiro carregado sob a política atual ("sem cookies publicitários", "nenhum uso atual de dados de terceiros depende de banner de consentimento") é exposição direta de LGPD art. 11 e de promessa pública falsa.
11. Implementar **banner de consentimento com "rejeitar tudo"** e **opt-out** antes da tag.

**Sobre cobrança futura:**

12. **T2, T8, T9, P4, X7** — Termos de cobrança, identificação do fornecedor (CPF/CNPJ + endereço) e regras de arrependimento/renovação/cancelamento **antes** de qualquer checkout.

---

## 9. Decisões que dependem do product owner (não são jurídicas)

1. O limite de 2/dia é **por usuário** ou **por organização**? (a organização é o tenant — `acesso.empresaId` — e é o mais coerente com o modelo de dados, mas muda o desenho para equipes).
2. O que conta como "laudo criado": rascunho local, visita sincronizada, PDF gerado, ou todos?
3. Quando reseta o contador — 00:00 de qual fuso? E o que acontece com quem já criou 3 laudos no dia da virada?
4. `POST /api/v1/modelos/importar/[token]` no plano Gratuito: copia permitida ou bloqueada? (hoje o Termo promete que salva cópia — `conteudo.ts:164`).
5. Modelos personalizados **já existentes** de um usuário que rebaixa do Pro para o Gratuito: continuam editáveis?
6. O popup entra ou não? (a recomendação técnica é: **não**; e se entrar, com que frequência e em quais telas — nunca em visita/PDF/assinatura/entrega).
7. O AdSense entra **nesta rodada**? Se sim, o banner de consentimento é pré-requisito bloqueante.
8. Os preços de referência continuam na home? E os cards pagos passam a ter CTA de waitlist?
9. Enterprise: só pode ser vendido depois de SSO/API/marca própria existirem — ou o card sai da home?

---

## 10. Referências normativas utilizadas

- **Lei 8.078/1990 (CDC)** — texto compilado, Presidência da República: arts. 6º (III, IV, VI, parágrafo único), 20, 30, 31, 35, 36, 37 (§1º, §2º, §3º), 38, 39 (I, IV, VI), 42-A, 46, 47, 49 e parágrafo único, 50, 51 (IV, XI, XIII, XVIII, §1º), 54 (§4º), 65.
- **Lei 12.965/2014 (Marco Civil da Internet)** — art. 7º (I, VI, VIII, IX, X, XI, XII, XIII), art. 8º caput, art. 9º §3º (neutralidade — **aplica a conexão/transmissão, não a aplicações**; ver Seção 4.2, item (d)), art. 11, art. 16.
- **Lei 13.709/2018 (LGPD)** — arts. 5º, 6º, 7º, 8º §5º, 11, 18; **Resolução ANPD nº 19/2024** (transferência internacional).
- **Lei 12.965/2014 e Decreto 8.771/2016** — contexto de neutralidade (aplicabilidade delimitada).
- **Google AdSense Program policies** (support.google.com/adsense/answer/48182) e **Ad placement policies** (answer/1346295) — *Ads interfering*; ads em pop-ups; navegação; **Create an ad blocking recovery message** (answer/11576085) — *Custom choice* ("allow ads **or subscribe to your site**").
- **Constituição Federal**, art. 5º (II, XIV, XV, XVII, LXXIX) e art. 170.

---

## 11. Ressalva final

Este documento foi produzido por análise de código-fonte e de texto legal publicado, com o objetivo de orientar produto, engenharia e redação de documentos. **Ele não é parecer de advogado, não constitui consultoria jurídica e não substitui a análise de profissional habilitado.** Para os itens de risco **Alto** — em especial o bloqueio por adblock (Seção 4), a ativação de AdSense sem consentimento (Seção 7.2/7.3) e o go-live de cobrança (Seção 6) — recomenda-se validação por advogado com atuação em Direito do Consumidor e SaaS antes da implementação em produção. Os itens de **Baixo** risco podem seguir com as correções de texto aqui propostas, observadas asconditionally de versioning (T4).

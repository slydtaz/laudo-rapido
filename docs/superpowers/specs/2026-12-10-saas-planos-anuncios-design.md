# SaaS, plano Enterprise e anúncios — design

Data: 2026-12-10
Status: aprovado — revisado contra o código por DeepSeek (agente principal) em 2026-12-10

## 1. Objetivo

Definir o modelo de negócio do Laudo Rápido sem quebrar a promessa atual do plano
Gratuito (visitas ilimitadas, uso offline e laudo em PDF) nem expor o laudo do
cliente final a publicidade.

O desenho cobre:

- assinatura por organização (`planos_empresa`);
- recursos por plano (entitlements) verificáveis no servidor;
- plano Enterprise com contrato e recursos corporativos;
- anúncios próprios (first-party) no plano Gratuito;
- posições e formatos de anúncio;
- detecção de bloqueador de anúncios sem bloquear o uso;
- ajustes de transparência (política de privacidade/cookies).

## 2. Decisões

### 2.1 Planos

| Plano | Preço | Anúncios | Foco |
| --- | --- | --- | --- |
| Gratuito | R$ 0 | Sim (first-party) | Técnico começando; visitas ilimitadas |
| Pro | R$ 29,90/mês | Não | Profissional individual |
| Equipe | R$ 79,90/mês | Não | Pequena equipe com papéis e atividade |
| Enterprise | Sob consulta | Não | Frota, contrato, SSO, API e auditoria |

O Gratuito continua sem limite de visitas. A monetização vem dos anúncios e do
upgrade para Pro/Equipe/Enterprise; não introduzimos limite de laudos que
contradiga a promessa vigente.

### 2.2 Entitlements (fonte de verdade no código)

`src/lib/saas/planos.ts` passa a expor `PLANO_RECURSOS`:

- `anuncios: boolean`
- `sso: boolean`
- `api: boolean`
- `auditoriaExportavel: boolean`
- `marcaPropria: boolean`
- `suporte: 'comunidade' | 'email' | 'prioritario' | 'dedicado'`
- `retencaoAuditoriaDias: number | null`

Regras:

- Gratuito: anúncios; suporte comunidade; retenção 7 dias.
- Pro: sem anúncios; suporte por e-mail; retenção 30 dias.
- Equipe: sem anúncios; suporte prioritário; retenção 90 dias.
- Enterprise: sem anúncios; SSO, API, auditoria exportável, marca própria,
  suporte dedicado; retenção 365 dias.

O servidor resolve o plano efetivo; o cliente nunca decide se tem direito a um
recurso pago.

### 2.3 Assinatura

Não há gateway de cobrança nesta versão. A tabela `planos_empresa` nasce com
origem `manual` e campos para gateway (`gateway_cliente_id`,
`gateway_assinatura_id`) para integração futura (Stripe ou outro).

Estados: `ativa`, `trial`, `inadimplente`, `cancelada`.
Regras de downgrade: `cancelada`, `inadimplente`, período expirado ou trial
expirado caem para `gratuito`. Organização sem registro = Gratuito.

### 2.4 Anúncios

Anúncios **próprios** nesta fase. Não há script de rede de anúncios, pixel,
cookie publicitário ou perfilamento. Isso mantém a CSP atual e evita necessidade
de consentimento de terceiros.

Formato do registro (`anuncios`):

- `titulo`, `corpo`, `rotulo` (patrocinador), `cta_label`, `cta_url`,
  `imagem_url` (opcional);
- `formato`: `faixa` ou `card`;
- `posicao`: `inicio` (dashboard) ou `historico` (lista de laudos);
- vigência (`inicio_em`, `fim_em`), `ativo`, `prioridade`.

Conteúdo é estruturado (sem HTML livre), renderizado por componente React.

### 2.5 Onde os anúncios aparecem

- **Dashboard** (`/`): faixa depois dos atalhos do workspace.
- **Histórico** (`/visitas`): card após a lista de laudos.

Nunca aparecem:

- no laudo aberto, no PDF ou na entrega pública `/o/:token`;
- no fluxo de assinatura/fotos;
- em login, cadastro, recuperação de senha, termos, privacidade e cookies;
- em telas de manutenção/offline;
- para planos pagos.

### 2.6 Detecção de adblock

Bait element fora da tela com classes conhecidas (`adsbox`, `ad-banner`,
`pub_300x250`). Após ~180 ms verificamos `offsetHeight/offsetWidth`, `display`,
`visibility` e `opacity`.

Se bloqueado:

- o app continua funcionando;
- o slot mostra um aviso curto e um link para `/planos`;
- o usuário pode fechar o aviso naquela página;
- nenhum modal, overlay ou bloqueio de conteúdo.

### 2.7 Transparência

A política de privacidade e a política de cookies passam a declarar:

- anúncios próprios no Gratuito, servidos pelo nosso domínio;
- ausência de cookies/pixels de publicidade e de perfilamento;
- planos pagos sem anúncios;
- regra de consentimento caso uma rede de terceiros seja adotada no futuro.

## 3. Backend

### 3.1 Tabelas

`planos_empresa` (1:1 com `empresas`):

- `empresa_id` PK/FK;
- `plano_id` (`gratuito|pro|equipe|empresas`);
- `status` (`ativa|trial|inadimplente|cancelada`);
- `origem` (`manual|gateway`);
- `assentos`, `preco_centavos`, `moeda`;
- `trial_ate`, `periodo_fim`;
- `gateway_cliente_id`, `gateway_assinatura_id`;
- `observacao`, `criado_em`, `atualizado_em`.

`anuncios`:

- campos do item 2.4;
- `impressoes` e `cliques` para medição básica.

`anuncio_eventos`:

- `anuncio_id`, `empresa_id`, `tipo` (`impressao|clique`), `criado_em`;
- permite auditar medição sem guardar IP ou dado pessoal.

### 3.2 API

`GET /api/v1/plano` (autenticado):

```json
{
  "plano": { "id": "gratuito", "status": "ativa", "recursos": { "anuncios": true } },
  "anuncios": { "inicio": [], "historico": [] }
}
```

- não expõe gateway, preço interno ou observações;
- tolera tabela ausente (fallback Gratuito) durante rollout.

`POST /api/v1/anuncios/evento` (autenticado):

- body `{ anuncioId, tipo }` validado por Zod;
- só aceita anúncio ativo enquanto o plano exibe anúncios;
- incrementa contador e grava evento.

### 3.3 Enforcement

- `obterPlanoEfetivo(empresaId)` no servidor;
- anúncios só são retornados se `recursos.anuncios` for verdadeiro;
- qualquer recurso pago futuro (SSO, API, exportação) usa o mesmo resolvedor;
- o cliente nunca envia `planoId`/`empresaId` para decidir entitlement.

## 4. Frontend

- `usePlano()`: busca `/api/v1/plano` uma vez por página; falha = não exibe
  anúncios (protege assinantes).
- `AnuncioPlanoGratuito`: label "Publicidade", conteúdo estruturado, CTA,
  fechar, aviso de adblock.
- `detectarAdblock()`: bait isolado, sem dependências.
- Estilos no `globals.css` com borda tracejada discreta e contraste AA.

## 5. Não-objetivos

- Cobrança automática/cartão nesta versão.
- Anúncios de terceiros, AdSense, pixels ou retargeting.
- Anúncios no laudo, PDF ou entrega ao cliente final.
- Bloquear acesso por adblock.
- Limitar visitas do plano Gratuito.

## 6. Riscos

1. **Confiança**: anúncio em app profissional pode parecer degradação. Mitigação:
   fora do laudo/PDF, formato discreto, remoção no Pro, CTA de upgrade.
2. **Legal**: a política atual afirma "não há anúncios". Precisa ser atualizada
   antes de ativar em produção; terceiros exigiriam consentimento e CSP.
3. **Enterprise**: SSO/API/auditoria ainda não implementados. O plano deve ser
   vendido como "sob consulta" e os recursos entregues antes de contrato.
4. **Medição**: contadores sem IP; eventos podem ser abusados. Rate limit e
   validação de anúncio ativo limitam o impacto.

## 7. Rollout

1. Migration aditiva `0019_saas_planos_anuncios.sql`.
2. Entitlements + resolvedor + API.
3. Componente de anúncio + posições + detector.
4. Textos legais e i18n.
5. Testes unitários e build.
6. Aplicar migration no preview e validar em desktop/mobile.

Observação de ambiente: o login do banco de preview tem apenas DML. A
`0019_saas_planos_anuncios.sql` precisa ser aplicada por um login com DDL; até
lá, a API cai no Gratuito e o componente usa o anúncio padrão do produto. O
script `scripts/migrar.ts` foi ajustado para abrir uma conexão `max: 1`, que
aceita o arquivo inteiro com `BEGIN...COMMIT`.

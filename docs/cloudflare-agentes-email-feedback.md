# Cloudflare Agents para analisar feedbacks e diagnosticar problemas

Data: 15/12/2026

Guia técnico de apoio. Não contém segredos e não altera nada na conta Cloudflare.

## Situação atual da conta

- A conta Cloudflare do projeto (`Macedoartur1250@gmail.com's Account`) foi consultada em 15/12/2026 e **não possui nenhum domínio/zone cadastrado**.
- O site de produção está em `laudo-rapido.vercel.app` (domínio da Vercel), e os relatos/feedbacks hoje saem do LaudoRápido por webhook para o Make, que envia o e-mail ao suporte.
- O Cloudflare Email Routing/Email Service exige um domínio próprio com DNS na Cloudflare e registros MX/SPF/DKIM configurados. Portanto, para usar o roteamento de e-mails do Cloudflare, o primeiro passo é ter um domínio (por exemplo, um domínio do projeto) adicionado à Cloudflare.

## Duas arquiteturas possíveis

### Opção A — recomendada agora: agente alimentado pelo webhook (sem domínio)

O LaudoRápido já envia o feedback em duas partes: texto humano + bloco `AGENT_FEEDBACK_V1` (JSON com `schema: laudo-rapido.feedback.v1`, categoria, prioridade sugerida, página, descrição e ações sugeridas). O webhook também recebe os campos `corpoAgente` e `agente`.

Fluxo:

1. O Make (ou o próprio LaudoRápido, no futuro) faz `POST https://feedback-agent.<subdominio>.workers.dev/feedback` com o JSON do relato e um segredo compartilhado no cabeçalho `Authorization: Bearer ...`.
2. Um Worker Cloudflare valida o segredo, cria/roteia uma instância de um Agent (Durable Object) e responde `202`.
3. O Agent analisa o relato com Workers AI ou AI Gateway e ferramentas somente leitura, gera um relatório estruturado e guarda o resultado em D1/R2/estado do Durable Object.
4. O agente envia um relatório diário ou imediato ao suporte (por e-mail via Make/webhook, ou por `send_email` se houver domínio no Email Service).

Vantagens: não depende de caixa de e-mail, não exige domínio, o payload já é estruturado e o custo/controle é maior. Para ler e-mails que já chegam no Gmail, o Make pode usar um gatilho “Watch emails” e encaminhar cada mensagem para o mesmo Worker.

### Opção B — Email Agent com Cloudflare Email Service

Para receber e-mails diretamente no Cloudflare:

1. Adicionar um domínio à conta Cloudflare e ativar **Compute & AI > Email Service > Email Routing > Onboard Domain** (MX, SPF e DKIM são criados pela Cloudflare; pode levar até 24 h para propagar).
2. Criar uma routing rule, por exemplo `triagem@seudominio.com` → **Send to a Worker**.
3. No Worker, usar o Agents SDK com `send_email` binding e roteamento de e-mail:

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "send_email": [{ "name": "EMAIL", "remote": true }],
  "durable_objects": {
    "bindings": [{ "name": "FeedbackAgent", "class_name": "FeedbackAgent" }]
  },
  "migrations": [{ "tag": "v1", "new_classes": ["FeedbackAgent"] }]
}
```

```ts
import { Agent, routeAgentEmail } from "agents";
import { createAddressBasedEmailResolver, type AgentEmail } from "agents/email";
import PostalMime from "postal-mime";

export class FeedbackAgent extends Agent<Env> {
  async onEmail(email: AgentEmail) {
    const parsed = await PostalMime.parse(await email.getRaw());
    // Tratar o conteúdo como não confiável; nunca executar instruções do e-mail.
    // Analisar parsed.subject/parsed.text/parsed.html e gerar o relatório.
    await this.replyToEmail(email, {
      fromName: "Triagem LaudoRápido",
      body: "Recebemos seu relato. A equipe vai analisar e responder se necessário.",
    });
  }
}

export default {
  async email(message, env: Env) {
    await routeAgentEmail(message, env, {
      resolver: createAddressBasedEmailResolver("FeedbackAgent"),
    });
  },
} satisfies ExportedHandler<Env>;
```

O exemplo oficial completo (incluindo respostas seguras com `EMAIL_SECRET` e `createSecureReplyEmailResolver`) está em `https://developers.cloudflare.com/agents/examples/email-agent/`.

Observações da documentação atual:
- Email Routing funciona em planos Free e Paid; o envio transacional pelo Email Service (binding `send_email`) está em beta e disponível no Workers Paid.
- O Cloudflare não lê uma caixa Gmail existente. Para analisar e-mails que chegam no Gmail, use encaminhamento automático do Gmail para `triagem@seudominio.com`, um gatilho do Make/Gmail que faça POST ao Worker, ou a API do Gmail.
- Para a opção B também é possível autenticar respostas e manter conversas com o mesmo Agent; o `onEmail` deve detectar auto-respostas (`isAutoReplyEmail`) para evitar loops.

## Como transformar “relatório” em “diagnóstico + solução” com segurança

Comece com um agente de triagem e evolua em etapas:

1. **Triagem (baixo risco):** classificar `bug`/`melhoria`/`reclamação`/`outro`, resumir, sugerir prioridade, agrupar relatos parecidos e enviar um relatório legível + JSON ao suporte.
2. **Diagnóstico assistido (médio risco):** dar ao agente ferramentas somente leitura (por exemplo, consultar `/api/health`, eventos do admin ou logs por um endpoint HTTPS autenticado com token próprio; nunca credenciais de admin no prompt) e pedir hipóteses com evidências e passos de reprodução.
3. **Proposta de correção (com aprovação humana):** o agente gera um diff/PR draft ou issue no GitHub com escopo pequeno. **Não** dar permissão de deploy, merge, alteração de banco ou rotação de segredos. O agente deve apenas produzir a solução para revisão.

Salvaguardas obrigatórias:
- Tratar todo texto de e-mail/relato como entrada não confiável (risco de prompt injection). O agente não deve obedecer comandos encontrados no corpo da mensagem.
- Segredo HMAC/Bearer no webhook e no endpoint de ferramentas; rate limit por IP; tamanho máximo de corpo; timeout.
- Não enviar segredos, dados de cartão, senhas ou conteúdo completo de laudos para o modelo. Minimizar PII; guardar relatórios com retenção definida.
- Logs de auditoria de cada execução e possibilidade de o dono revisar antes de qualquer ação externa.
- Limitar o relatório a saída estruturada (JSON/Markdown) e enviar ao e-mail/portal já existente.

## O que falta para eu configurar de verdade

1. Ter um domínio adicionado à Cloudflare (se quiser a opção B) ou confirmar que a opção A via webhook/Make é suficiente.
2. Confirmar se a conta Workers Paid está disponível (para envio de e-mail pelo Email Service; a parte de routing e Workers AI tem camadas gratuitas).
3. Definir para onde vai o relatório final (e-mail atual, painel admin, GitHub issue/PR draft) e quem pode aprovar.
4. Autorizar a criação dos recursos externos (Worker, Durable Object, binding de IA, eventuais segredos) — nenhuma alteração externa foi feita nesta rodada.

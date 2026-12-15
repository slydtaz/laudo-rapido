# Cobrança de planos pagos com Asaas

Data: 15/12/2026

Sistema já implementado no código, **desligado por padrão**. Enquanto `BILLING_ATIVO` não estiver ligado e a chave do Asaas não estiver configurada na Vercel, a tela `/planos` continua mostrando o card “Planos pagos chegando em breve” e nenhum checkout é iniciado.

## O que já está pronto

- Migração `migrations/0027_billing_asaas.sql` com:
  - `checkouts_assinatura`: checkouts pendentes/pagos/cancelados/expirados, `externalReference` único, valor, expiração e criador;
  - `eventos_billing`: idempotência dos webhooks pelo `id` do evento;
  - `pagamentos_billing`: histórico de pagamentos/renovações por assinatura;
  - índices em `planos_empresa.gateway_cliente_id` e `gateway_assinatura_id`.
- Cliente Asaas (`src/lib/billing/asaas.ts`):
  - `POST /v3/checkouts` com `chargeTypes: ["RECURRENT"]`, `subscription.cycle: "MONTHLY"`, `items` e `callback` para `/planos?billing=sucesso|cancelado|expirado`;
  - `DELETE /v3/subscriptions/{id}` para cancelamento;
  - suporte a sandbox/produção por variável de ambiente.
- Serviço (`src/lib/billing/servico.ts`):
  - `iniciarCheckout` cria checkout hospedado e reaproveita link pendente ainda válido (60 min);
  - `cancelarAssinaturaPlano` remove a assinatura no Asaas e marca o plano como `cancelada`;
  - `processarEventoAsaas` idempotente, com:
    - `CHECKOUT_PAID` → ativa o plano (`planos_empresa` com `origem: gateway`, `status: ativa`, `periodoFim` +30 dias) e guarda o `customer` do Asaas;
    - `CHECKOUT_CANCELED` / `CHECKOUT_EXPIRED` → atualiza o checkout;
    - `PAYMENT_CONFIRMED` / `PAYMENT_RECEIVED` → registra pagamento, vincula `subscription`, ativa/renova o plano (`periodoFim` = vencimento ou agora + 30 dias, sempre pegando a maior data já existente para não somar dias em duplicidade);
    - `PAYMENT_OVERDUE` → `status: inadimplente` (o resolvedor de plano cai para o Gratuito);
    - `PAYMENT_REFUNDED` / `PAYMENT_PARTIALLY_REFUNDED` / `PAYMENT_CHARGEBACK_REQUESTED` → `status: cancelada`;
    - `SUBSCRIPTION_CREATED` / `SUBSCRIPTION_UPDATED` → vincula cliente/assinatura e inativa se a assinatura não estiver ativa;
    - `SUBSCRIPTION_INACTIVATED` / `SUBSCRIPTION_DELETED` → `status: cancelada`;
    - eventos desconhecidos → registrados como `ignorado` sem erro.
  - `planos_empresa` com contrato Enterprise manual não é rebaixado por evento de assinatura.
- Rotas:
  - `POST /api/v1/planos/checkout` (autenticado; somente proprietário/admin; body `{ planoId: "pro" | "equipe" }`);
  - `POST /api/v1/planos/cancelar` (autenticado; proprietário/admin);
  - `POST /api/webhooks/asaas` (público, autenticado pelo header `asaas-access-token`, comparação timing-safe; falha fechado sem `ASAAS_WEBHOOK_SECRET`; limite de corpo de 200 KB).
- `/api/v1/plano` agora devolve `billing: { ativo, gateway, planos }` e `assinatura: { origem, gerenciada, statusGateway }`, sem expor IDs/segredos do gateway.
- Tela `/planos`: com billing ativo mostra o catálogo, botões “Assinar Pro/Equipe”, link de contato para Enterprise e “Cancelar assinatura” quando a assinatura é gerenciada pelo gateway. Homepage pública e FAQ também mudam automaticamente quando `billingAtivo` estiver ligado.
- Webhook liberado no middleware apenas em `/api/webhooks/asaas` (as demais rotas continuam protegidas).

## Variáveis de ambiente na Vercel (Production)

Configurar somente quando a conta Asaas existir:

| Variável | Exemplo / observação |
|---|---|
| `BILLING_ATIVO` | `1` para ligar a contratação; omitido/`0` mantém “em breve” |
| `ASAAS_API_KEY` | chave de API do Asaas (produção ou sandbox); **nunca** versionar |
| `ASAAS_API_URL` | produção: `https://api.asaas.com/v3`; sandbox: `https://api-sandbox.asaas.com/v3` |
| `ASAAS_CHECKOUT_BASE_URL` | produção: `https://asaas.com/checkoutSession/show`; sandbox: `https://sandbox.asaas.com/checkoutSession/show` |
| `ASAAS_BILLING_TYPES` | padrão `CREDIT_CARD`; para checkout recorrente recomendamos cartão de crédito (PIX recorrente no Asaas não tem débito automático) |
| `ASAAS_WEBHOOK_SECRET` | token de 32–255 caracteres, sem espaços, diferente da API Key; o mesmo valor vai no `authToken` do webhook do Asaas |
| `APP_URL` | `https://laudo-rapido.vercel.app` (usado nos callbacks de retorno) |

## Configuração no painel do Asaas (www.asaas.com)

1. Criar a conta e concluir a verificação. Comece pelo **Sandbox** (`https://sandbox.asaas.com`) para testar sem dinheiro real.
2. Em **Integrações → Chaves de API**, gerar a chave (sandbox e produção são separadas). Salvar na Vercel em `ASAAS_API_KEY` e ajustar `ASAAS_API_URL`/`ASAAS_CHECKOUT_BASE_URL` conforme o ambiente.
3. Em **Integrações → Webhooks**, criar um webhook:
   - URL: `https://laudo-rapido.vercel.app/api/webhooks/asaas`
   - Token de autenticação (`authToken`): um segredo aleatório de 32+ caracteres salvo em `ASAAS_WEBHOOK_SECRET`
   - Envio: `SEQUENTIALLY`
   - Eventos recomendados:
     - Checkout: `CHECKOUT_PAID`, `CHECKOUT_CANCELED`, `CHECKOUT_EXPIRED`
     - Pagamentos: `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_PARTIALLY_REFUNDED`, `PAYMENT_CHARGEBACK_REQUESTED`
     - Assinaturas: `SUBSCRIPTION_CREATED`, `SUBSCRIPTION_UPDATED`, `SUBSCRIPTION_INACTIVATED`, `SUBSCRIPTION_DELETED`
4. Aplicar a migração `0027_billing_asaas.sql` pelo endpoint protegido:

   ```sh
   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://laudo-rapido.vercel.app/api/cron/migracoes
   ```

5. Só depois de testar no sandbox, colocar as chaves de produção, definir `BILLING_ATIVO=1` e fazer novo deploy.
6. Teste real sugerido (sandbox): criar checkout pelo `/planos`, pagar com os dados de teste do Asaas, confirmar webhook recebido (tabela `eventos_billing` status `processado`), plano ativado, cancelar assinatura e confirmar retorno ao Gratuito.

## Checklist antes de ligar em produção

- [ ] Migração 0027 aplicada.
- [ ] `ASAAS_API_KEY`, `ASAAS_WEBHOOK_SECRET`, `ASAAS_API_URL`, `ASAAS_CHECKOUT_BASE_URL`, `APP_URL` configurados.
- [ ] Webhook criado com os eventos acima e `authToken` igual ao `ASAAS_WEBHOOK_SECRET`.
- [ ] Teste completo no sandbox (checkout, pagamento, renovação, vencimento, cancelamento, duplicidade de evento).
- [ ] **Atualizar os textos legais** em `src/lib/legal/conteudo.ts`: quando `BILLING_ATIVO=1`, remover as frases “Os planos pagos estão em desenvolvimento e ainda não podem ser contratados nesta versão” dos Termos e ajustar a seção de Planos/Preços/Cobrança para refletir a contratação ativa via Asaas (a base de arrependimento de 7 dias, renovação com aviso e cancelamento sem carência já está escrita). A Privacidade já menciona o Asaas como operador e os dados de pagamento; a Política de Cookies já informa que o checkout é hospedado pelo Asaas.
- [ ] Conferir se a página `/planos` mostra catálogo e botões (em vez do card “Planos pagos chegando em breve”).
- [ ] Monitorar os primeiros eventos em `eventos_billing`, `pagamentos_billing` e `planos_empresa`.

## Observações e limites atuais

- O plano Enterprise não tem checkout automático; o botão abre o e-mail de contato.
- O cancelamento encerra o plano imediatamente (o resolvedor atual trata `status: cancelada` como retorno ao Gratuito) — se o produto quiser manter o acesso até o fim do período já pago, será necessário ajustar `resolverPlano` e o fluxo de cancelamento.
- Não há e-mail transacional próprio para aviso de pagamento; o Asaas envia as notificações da conta e o webhook mantém o estado local.
- O histórico de pagamentos fica em `pagamentos_billing`; não armazenamos dados de cartão (o checkout é hospedado pelo Asaas).

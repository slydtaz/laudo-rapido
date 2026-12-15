-- 0027_billing_asaas.sql - checkouts, eventos e pagamentos do gateway Asaas.
-- O plano efetivo continua em planos_empresa; estas tabelas guardam a trilha
-- auditável e idempotente da contratação e renovação.

CREATE TABLE "checkouts_assinatura" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"plano_id" text NOT NULL,
	"gateway" text NOT NULL DEFAULT 'asaas',
	"gateway_checkout_id" text NOT NULL,
	"gateway_url" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pendente',
	"external_reference" text NOT NULL,
	"valor_centavos" integer NOT NULL,
	"criado_por" uuid REFERENCES "usuarios"("id") ON DELETE SET NULL,
	"expira_em" timestamp,
	"pago_em" timestamp,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	"atualizado_em" timestamp NOT NULL DEFAULT now(),
	CONSTRAINT "checkouts_assinatura_plano_check" CHECK ("plano_id" IN ('pro', 'equipe')),
	CONSTRAINT "checkouts_assinatura_status_check" CHECK ("status" IN ('pendente', 'pago', 'cancelado', 'expirado')),
	CONSTRAINT "checkouts_assinatura_valor_check" CHECK ("valor_centavos" > 0)
);

CREATE UNIQUE INDEX "checkouts_assinatura_gateway_checkout_id_unique"
	ON "checkouts_assinatura" ("gateway_checkout_id");
CREATE UNIQUE INDEX "checkouts_assinatura_external_reference_unique"
	ON "checkouts_assinatura" ("external_reference");
CREATE INDEX "checkouts_assinatura_empresa_status_idx"
	ON "checkouts_assinatura" ("empresa_id", "status");

CREATE TABLE "eventos_billing" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gateway" text NOT NULL DEFAULT 'asaas',
	"gateway_evento_id" text NOT NULL,
	"tipo" text NOT NULL,
	"status" text NOT NULL DEFAULT 'recebido',
	"empresa_id" uuid REFERENCES "empresas"("id") ON DELETE SET NULL,
	"plano_id" text,
	"gateway_checkout_id" text,
	"gateway_assinatura_id" text,
	"gateway_pagamento_id" text,
	"valor_centavos" integer,
	"erro" text,
	"recebido_em" timestamp NOT NULL DEFAULT now(),
	"processado_em" timestamp,
	CONSTRAINT "eventos_billing_status_check" CHECK ("status" IN ('recebido', 'processado', 'ignorado', 'erro'))
);

CREATE UNIQUE INDEX "eventos_billing_gateway_evento_id_unique"
	ON "eventos_billing" ("gateway", "gateway_evento_id");
CREATE INDEX "eventos_billing_empresa_idx" ON "eventos_billing" ("empresa_id");
CREATE INDEX "eventos_billing_status_idx" ON "eventos_billing" ("status");

CREATE TABLE "pagamentos_billing" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gateway" text NOT NULL DEFAULT 'asaas',
	"gateway_pagamento_id" text NOT NULL,
	"empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE CASCADE,
	"plano_id" text NOT NULL,
	"gateway_assinatura_id" text,
	"status" text NOT NULL,
	"valor_centavos" integer NOT NULL,
	"vencimento_em" timestamp,
	"pago_em" timestamp,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	"atualizado_em" timestamp NOT NULL DEFAULT now(),
	CONSTRAINT "pagamentos_billing_plano_check" CHECK ("plano_id" IN ('gratuito', 'pro', 'equipe', 'empresas'))
);

CREATE UNIQUE INDEX "pagamentos_billing_gateway_pagamento_id_unique"
	ON "pagamentos_billing" ("gateway", "gateway_pagamento_id");
CREATE INDEX "pagamentos_billing_empresa_idx" ON "pagamentos_billing" ("empresa_id");
CREATE INDEX "pagamentos_billing_empresa_criado_idx" ON "pagamentos_billing" ("empresa_id", "criado_em" DESC);

CREATE INDEX "planos_empresa_gateway_cliente_idx" ON "planos_empresa" ("gateway_cliente_id");
CREATE INDEX "planos_empresa_gateway_assinatura_idx" ON "planos_empresa" ("gateway_assinatura_id");

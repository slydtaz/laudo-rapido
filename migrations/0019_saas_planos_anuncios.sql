-- 0019_saas_planos_anuncios.sql - plano comercial por organização e anúncios
-- próprios do plano Gratuito. Sem gateway nesta versão: campos ficam prontos.

CREATE TABLE "planos_empresa" (
	"empresa_id" uuid PRIMARY KEY REFERENCES "empresas"("id") ON DELETE CASCADE,
	"plano_id" text NOT NULL DEFAULT 'gratuito',
	"status" text NOT NULL DEFAULT 'ativa',
	"origem" text NOT NULL DEFAULT 'manual',
	"assentos" integer,
	"preco_centavos" integer,
	"moeda" text NOT NULL DEFAULT 'BRL',
	"trial_ate" timestamp,
	"periodo_fim" timestamp,
	"gateway_cliente_id" text,
	"gateway_assinatura_id" text,
	"observacao" text,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	"atualizado_em" timestamp NOT NULL DEFAULT now(),
	CONSTRAINT "planos_empresa_plano_check" CHECK ("plano_id" IN ('gratuito', 'pro', 'equipe', 'empresas')),
	CONSTRAINT "planos_empresa_status_check" CHECK ("status" IN ('ativa', 'trial', 'inadimplente', 'cancelada')),
	CONSTRAINT "planos_empresa_origem_check" CHECK ("origem" IN ('manual', 'gateway'))
);

CREATE TABLE "anuncios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"corpo" text NOT NULL,
	"rotulo" text,
	"cta_label" text NOT NULL DEFAULT 'Saiba mais',
	"cta_url" text NOT NULL,
	"imagem_url" text,
	"formato" text NOT NULL DEFAULT 'faixa',
	"posicao" text NOT NULL DEFAULT 'inicio',
	"ativo" boolean NOT NULL DEFAULT true,
	"prioridade" integer NOT NULL DEFAULT 0,
	"inicio_em" timestamp,
	"fim_em" timestamp,
	"impressoes" integer NOT NULL DEFAULT 0,
	"cliques" integer NOT NULL DEFAULT 0,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	CONSTRAINT "anuncios_formato_check" CHECK ("formato" IN ('faixa', 'card')),
	CONSTRAINT "anuncios_posicao_check" CHECK ("posicao" IN ('inicio', 'historico'))
);

CREATE INDEX "anuncios_posicao_ativo_idx" ON "anuncios" ("posicao", "ativo", "prioridade");

CREATE TABLE "anuncio_eventos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"anuncio_id" uuid NOT NULL REFERENCES "anuncios"("id") ON DELETE CASCADE,
	"empresa_id" uuid REFERENCES "empresas"("id") ON DELETE SET NULL,
	"tipo" text NOT NULL,
	"criado_em" timestamp NOT NULL DEFAULT now(),
	CONSTRAINT "anuncio_eventos_tipo_check" CHECK ("tipo" IN ('impressao', 'clique'))
);

CREATE INDEX "anuncio_eventos_anuncio_idx" ON "anuncio_eventos" ("anuncio_id", "tipo");
CREATE INDEX "anuncio_eventos_empresa_idx" ON "anuncio_eventos" ("empresa_id");

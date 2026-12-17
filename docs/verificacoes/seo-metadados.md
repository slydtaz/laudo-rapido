# Metadados no `<head>` (htmlLimitedBots)

**Data:** 2026-12-17  
**Status:** verificado localmente (sem deploy)

## Arquivos e hashes (SHA-256)

| Arquivo | Hash |
|---|---|
| `next.config.ts` | `4A67DC44DD460AB208D044CCC9F0C3CADDEBC79A90025F1051245F33979D111C` (mudou depois em `og-image.md` só na lista de cache; `htmlLimitedBots` inalterado) |

## O que foi feito

- `next.config.ts`: `htmlLimitedBots` com a regex padrão do Next 15.5
  (`HTML_LIMITED_BOT_UA_RE` de `node_modules/next/dist/shared/lib/router/utils/html-bots.js`) **mais**
  `Googlebot` (o padrão só cobre `*-Google`/`Google-*`) e `HeadlessChrome` (UA do Lighthouse local).
  Comentário no config manda revisar a lista em upgrades do Next. Não foi usado `/.*/` (evita espera
  bloqueante de metadados para usuários comuns e risco futuro de `generateMetadata` com I/O).
- Conselho: `.agent-council/2026-12-17-seo-metadados-head/decision.md`.

## Evidências (build de produção local + `next start -p 3017`)

Posição de `description`, `canonical` e `title` no HTML de `/apresentacao` por User-Agent:

| User-Agent | headEnd | description | canonical | title |
|---|---|---|---|---|
| Chrome comum | 3126 | body | body | body |
| Sem UA | 3126 | body | body | body |
| Googlebot | 5244 | head | head | head |
| HeadlessChrome | 5244 | head | head | head |
| Bingbot | 5244 | head | head | head |
| WhatsApp | 5244 | head | head | head |
| Twitterbot | 5244 | head | head | head |
| facebookexternalhit | 5244 | head | head | head |

- Em navegador real com UA `HeadlessChrome` (CDP `Network.setUserAgentOverride` + Playwright):
  `document.head` tem `meta[name=description]` (conteúdo correto), `<title>` e `link[rel=canonical]`;
  `document.body` não tem nenhum deles.
- TTFB local (7 amostras, `/apresentacao`): Chrome comum média **0,033 s**; Googlebot (metadata
  bloqueante) média **0,049 s** (+~16 ms). Sem regressão para o usuário comum.
- Lighthouse (build local, mobile e desktop): SEO **0,91** com única falha `meta-description` — o
  `networkUserAgent` do Lighthouse é um Chrome emulado (`... Chrome/159.0.0.0 Mobile Safari/537.36`
  ou `... Chrome/159.0.0.0 Safari/537.36`), que por design continua no streaming; os demais audits
  de SEO passam. O objetivo real (bots/scrapers com metadados no `<head>`) foi confirmado por UA na
  tabela acima. Acessibilidade 1,00 e boas práticas 1,00.
- `npm run build`: concluído sem erros; rota `/apresentacao` segue dinâmica.

## Observação

- A causa-raiz do streaming é o layout dinâmico (nonce CSP por requisição via `headers()`); trocar
  para páginas estáticas exigiria repensar nonce/CSP e ficou fora do escopo (registrado no conselho
  como band-aid consciente). Requests sem User-Agent continuam com streaming (limitação do Next).

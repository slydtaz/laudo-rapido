# Imagem de compartilhamento (og:image)

**Data:** 2026-12-17  
**Status:** verificado localmente (sem deploy)

## Arquivos e hashes (SHA-256)

| Arquivo | Hash |
|---|---|
| `public/og-image.png` | `33804BA5ED84F674EF0A80CE0D808C1B044E2A732E74ACADCFD4128E9FBC11E6` |
| `src/app/(publico)/apresentacao/page.tsx` | `1920E2231B8BD12DD0A0CCB5D9C6E496977A7143DACCF1EE8E6A140CEC621E50` |
| `next.config.ts` | `4A67DC44DD460AB208D044CCC9F0C3CADDEBC79A90025F1051245F33979D111C` |
| `tests/icones-site.test.ts` | `67E0F90F7B69D4131C0B61357D8EF215619F59C10F378A545CDCF368DE93EC42` |

## O que foi feito

- `public/og-image.png` 1200×630, **125.416 bytes (122,5 KB)**, PNG com paleta de 256 cores.
  Renderizado com Sora/DM Sans reais (screenshot Playwright de template HTML montado sobre a home
  local, usando `adoptedStyleSheets` porque o CSP de produção bloqueia `<style>` inline); `sharp`
  usado só para quantizar a paleta. Copy derivada do H1 e de selos já existentes na home; dados de
  exemplo fictícios (Unidade Centro / Hoje · 14:32), como no mock decorativo.
- `page.tsx`: `openGraph.images` (`/og-image.png`, 1200×630, alt) e `twitter.card:
  'summary_large_image'` + `twitter.images` (alt).
- `next.config.ts`: `/og-image.png` na lista de assets com `Cache-Control: public, max-age=86400,
  stale-while-revalidate=604800`.
- `tests/icones-site.test.ts`: novo teste (dimensões via `sharp`, tamanho < 150 KB, metadata na
  página, paridade mínima do alt com "mesmo sem internet", cache no config). Orçamento dos ícones
  existente não foi alterado.

## Evidências (build de produção local + `next start -p 3017`)

- `GET /og-image.png`: 200, `content-type: image/png`, 125.416 bytes, `cache-control: public,
  max-age=86400, stale-while-revalidate=604800`.
- HTML de `/apresentacao` com UA Googlebot: `og:image`, `og:image:width` (1200), `og:image:height`
  (630), `og:image:alt`, `twitter:card=summary_large_image`, `twitter:image` e `twitter:image:alt`
  todos no `<head>`, com URL absoluta `https://laudo-rapido.vercel.app/og-image.png`.
- HTML com Chrome comum: as mesmas tags presentes (no body, por streaming metadata).
- Testes: `tests/icones-site.test.ts` (3 testes), `tests/home-apresentativa.test.tsx` e
  `tests/security-headers.test.ts` passando — 21 testes.
- Conselho: `.agent-council/2026-12-17-og-image/decision.md`.

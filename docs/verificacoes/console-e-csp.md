# Avisos de console, Permissions-Policy, CSP de dev e hidratação do nonce

**Data:** 2026-12-17  
**Status:** verificado localmente (sem deploy)

## Arquivos e hashes (SHA-256)

| Arquivo | Hash |
|---|---|
| `next.config.ts` | `FF555C8B66932D848846C6919BF756CCB26BD1B9231374469663604709835CD4` (atualizado depois em `seo-metadados.md`: `htmlLimitedBots`; `Permissions-Policy` inalterada) |
| `src/app/layout.tsx` | `8B46F3E382A6D5A3C0421E83D0D5E7D87263C994162EB7040BD5938771573046` |
| `src/app/(publico)/apresentacao/page.tsx` | `6C9B847B8BA1ECD678D47168ACB937F13BAEA6CEF57412C700AAD8019295E500` |
| `src/middleware.ts` | `73322FEA9EFED7176BBCB354328551680A38D9C88A3158AAAF887171FCB0E8CB` |
| `tests/security-headers.test.ts` | `E7AACE940C3E98868268DEB7059A8931F4B1D17958E11B5CD6FFAC96F22B3650` |

## O que mudou

- `next.config.ts`: removido `interest-cohort=()` da `Permissions-Policy` (feature extinta; o
  Chromium a acusava como não reconhecida). Não foi adicionada `browsing-topics=()` (Topics API
  também em remoção; o site não tem anúncios).
- `src/app/layout.tsx` e `src/app/(publico)/apresentacao/page.tsx`: `suppressHydrationWarning` nos
  dois `<script>` inline com `nonce` (script de preferências e JSON-LD), mantendo o nonce e a CSP.
- `src/middleware.ts` (`montarCsp`): no ramo já existente `NODE_ENV === 'development'`,
  `style-src 'self' 'unsafe-inline'` para os `<style>` em runtime do Next DevTools; produção
  continua `style-src 'self'` + `style-src-attr 'unsafe-inline'`.
- `tests/security-headers.test.ts`: assertiva negativa de `'unsafe-inline'` em `style-src` de
  produção (a regex usa `style-src ` com espaço para não casar `style-src-attr`), ausência de
  `interest-cohort` na `Permissions-Policy`, e teste do ramo dev com `vi.stubEnv('NODE_ENV',
  'development')` garantindo `script-src` sem `'unsafe-inline'`.

## Evidências

- `npx vitest run tests/security-headers.test.ts`: 2 testes passando.
- `npx vitest run tests/security-headers.test.ts tests/seguranca-ofensiva.test.ts ...`: segurança
  ofensiva passou; suíte direcionada ok (rodada anterior).
- Dev (`next dev -p 3017`): console do navegador (log Playwright) sem linhas ERROR/WARNING ao abrir
  `/apresentacao`; antes eram 17 (1 `interest-cohort`, 1 hidratação do nonce, 15 CSP do DevTools).
  CSP dev: `style-src 'self' 'unsafe-inline'`; `script-src 'self' 'nonce-…' 'strict-dynamic'
  'unsafe-eval'`.
- Build de produção (`npm run build`) + `next start`: CSP de produção
  `style-src 'self'; style-src-attr 'unsafe-inline'` (sem `'unsafe-inline'` em `style-src`),
  `script-src 'self' 'nonce-…' 'strict-dynamic'` (sem `'unsafe-inline'`); `Permissions-Policy:
  camera=(), microphone=(), geolocation=(), payment=(), usb=()`.
- Levantamento do conselho: `.agent-council/2026-12-17-saude-tecnica-front/decision.md`.

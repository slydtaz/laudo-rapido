# Melhorias de interface mobile e tablet — design

**Status:** aprovado - revisado por agente principal em 2026-12-17

## Intenção e porquê

O app já funciona em celular e tablet, mas a navegação móvel ainda ocupa duas faixas fixas no topo
(cabeçalho + abas, ~118px), os alvos de toque da folha "Mais" ficam abaixo de 44px e o conteúdo
de algumas telas usa margens apertadas (14px). Em tablet (641–860px) as cinco abas se esticam por
toda a largura. O objetivo é deixar o uso no celular e no tablet mais confortável e consistente
com o próprio tutorial ("a barra inferior leva às áreas principais"), sem mudar a identidade visual.

## Objetivos

- Mover a navegação principal do app para uma barra inferior fixa em telas ≤860px:
  - celular (≤640px): largura total, respeitando `env(safe-area-inset-bottom)`;
  - tablet (641–860px): dock flutuante centralizado (máx. 560px), com borda e sombra.
- Manter o cabeçalho superior compacto (marca, organização, notificações), liberando altura útil.
- Ajustar folga inferior de rodapé, toasts, banner de banco e área de conteúdo para nada ficar coberto.
- Elevar alvos de toque para ≥44px na folha "Mais", abas e ações administrativas no mobile.
- Dar acabamento à folha "Mais": puxador visual, cabeçalho fixo, opções em 44px e padding de safe area.
- Refinar espaçamentos no mobile: conteúdo do app 16px (celular) / 24px (tablet), seções da home
  um pouco mais compactas em telas pequenas e inputs do admin com 16px (evita zoom no iOS).

## Não objetivos

- Não redesenhar a home pública nem trocar paleta, fontes ou componentes visuais.
- Não alterar rotas, dados, APIs, autenticação ou permissões.
- Não mudar o layout desktop (>860px) do app, que continua com sidebar fixa.
- Não criar nova biblioteca ou dependência de UI.

## Abordagens consideradas

1. **Barra inferior fixa + dock no tablet (escolhida)**: maior ganho de área útil, alinhada ao texto
   do tutorial e ao padrão de apps móveis. Custo: ajustar rodapé/toasts/sheet para não colidirem.
2. **Manter abas no topo e só compactar alturas**: menor risco, mas continua consumindo duas linhas
   fixas e o problema de tablet esticado permanece.
3. **Menu hambúrguer**: libera altura, porém esconde áreas primárias e aumenta toques para navegar.

Escolha: abordagem 1, com dock flutuante no tablet e largura total no celular.

## Restrições e decisões

- CSS em `src/app/globals.css`; JSX em `src/components/NavegacaoApp.tsx` (apenas puxador semântico).
- O backdrop da folha "Mais" continua acima da barra (`z-index: 90` vs. `60`) e o bloqueio de rolagem
  existente permanece.
- `body:has(.app-shell) > footer` ganha `padding-bottom` no mobile/tablet; toasts e `.db-banner`
  sobem para não ficar atrás da barra.
- Alvos de toque: 44px mínimos na folha, 52px nas abas; `touch-action: manipulation`.
- Conteúdo do app: padding 16px no celular, 24px no tablet; admin: campos com 16px e botões ≥44px
  em ≤760px.
- Home pública em ≤479px: padding vertical das seções reduzido de forma leve, sem mudar estrutura.

## Arquivos afetados

- `src/components/NavegacaoApp.tsx` (puxador da folha).
- `src/app/globals.css` (barra inferior/dock, folha, rodapé, toast, banner, conteúdo, admin mobile).
- `src/app/admin/admin.css` (alvos de toque e campos no mobile).
- `src/app/(publico)/apresentacao/apresentacao.css` (respiro vertical em telas pequenas).
- `tests/ui-mobile-tablet.test.ts` (novo): regressões de CSS/estrutura.
- `docs/superpowers/plans/2026-12-17-melhorias-ui-mobile-tablet.md` (plano de execução).

## Critérios de sucesso

- Em 390px a barra fica no rodapé, 5 abas visíveis, sem overflow horizontal; no 768/820px vira dock
  centralizado sem cobrir conteúdo/rodapé; em 1024/1440px nada muda.
- Folha "Mais" continua bloqueando rolagem do fundo, rolando conteúdo e sem sobrepor rodapé.
- Rodapé legal, toasts e banner não ficam atrás da barra.
- Alvos de toque principais ≥44px; inputs do admin ≥16px em ≤760px.
- Suíte completa, build e verificação visual (390/768/820/1024/1440) sem regressões.

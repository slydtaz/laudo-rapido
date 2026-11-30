# UI: fix components that ignore theme and language preferences

## Diagnóstico inicial
Tema/idioma são globais em `ProvedorPreferencias`, `preferencias.ts` e `useT()`. `useT()` faz fallback para PT-BR quando uma chave não existe no idioma ativo. Portanto elementos que permanecem em outro idioma podem ser textos hardcoded, chaves ausentes em `src/lib/i18n/dicionario.ts`, conteúdo dinâmico persistido em português ou componentes fora do provedor. Cores que não mudam provavelmente usam cores Tailwind fixas em vez dos tokens CSS.

## Arquivos envolvidos
- `src/components/ProvedorPreferencias.tsx`
- `src/lib/config/preferencias.ts`, `src/lib/i18n/useT.ts`, `src/lib/i18n/dicionario.ts`
- telas e componentes identificados na varredura por strings hardcoded e cores fixas
- `src/app/globals.css`

## Plano
Fazer inventário de todas as chaves por idioma, remover strings de interface hardcoded, traduzir labels/erros/estados vazios, trocar cores fixas por tokens semânticos e testar todos os idiomas e temas nas telas relevantes.

## Estado
Auditoria concluída e correções aplicadas em 30/11/2026. Nada foi substituído por suposição: cada item abaixo foi reproduzido antes de mudar o código.

## Inventário (o que foi varrido)
- Dicionário: 225 chaves em `ptBR`, `en`, `es`, `fr` e `de`; nenhuma chave faltando, extra ou vazia. Coberto por `tests/i18n.test.ts`.
- Uso de `t('…')`: 201 chaves referenciadas no código; nenhuma ausente do dicionário.
- Texto JSX solto, `aria-label`, `placeholder`, `title` e `alt`: nenhum texto de interface fixo fora das páginas legais, que são PT-BR por decisão editorial (documento jurídico único).
- Cores fixas em componentes: nenhuma classe Tailwind de paleta (`text-gray-*`, `bg-white`, etc.). Restam apenas cores intencionais fora do tema: PDF (impressão em papel branco), logo do Google (marca) e `themeColor` do manifest.

## Achados e correções

### 1. Data da conta ignorava o idioma da interface (`src/app/(app)/conta/page.tsx`)
`new Date(perfil.criadoEm).toLocaleDateString()` sem locale usa o idioma do **sistema operacional**. Reproduzido: com o app em inglês e o sistema em pt-BR a tela mostrava `Account created on 20/11/2026`.

Correção: `src/lib/i18n/datas.ts` centraliza `formatarData`/`formatarHora` com `tagDoIdioma(idioma)`, a mesma tag aplicada em `document.documentElement.lang`. A tela de conta e o histórico de visitas passam a usar esse módulo; o mapa `LOCAIS` duplicado em `visitas/page.tsx` foi removido.

Prova RED→GREEN: revertendo apenas a linha da conta, `tests/conta-tela.test.tsx` falha com `Account created on 20/11/2026`; com a correção, passa com `Account created on Nov 20, 2026`.

### 2. Assinatura invisível no tema escuro (`src/components/AssinaturaCanvas.tsx`)
O canvas usava `bg-surface`; no tema escuro `--surface` é `#121c22`, e a tinta é fixa em `#111827` (contraste **1,03:1** — praticamente invisível). A tinta não pode seguir o tema: o PNG exportado tem fundo transparente e é composto sobre o papel branco do laudo, então inverter a tinta quebraria o PDF.

Correção: token semântico `--papel` (`#ffffff` nos dois temas, em `globals.css`), utilitário `bg-papel`, e a constante `COR_TINTA` documentada. Contraste tinta/papel: **17,74:1**.

### 3. Não é bug: mensagem fixa em `ProvedorConfiguracao.tsx`
`new Error('Não foi possível salvar a configuração.')` está em português, mas o único consumidor captura o erro e mostra `t('loginErroServidor')`. Não chega ao usuário; mantido para não introduzir churn sem ganho.

## Limitações registradas
- `metadata` e `themeColor` em `src/app/layout.tsx` são estáticos no servidor e não seguem a preferência do cliente. Localizar exigiria rotas por idioma; fora do escopo desta correção.
- O PDF (`src/lib/pdf/laudo.tsx`) é emitido em PT-BR por decisão de produto; não acompanha o idioma da interface.
- Telas do grupo `(app)` não puderam ser abertas localmente (sem `DATABASE_URL`). As regras corrigidas não dependem de dados: uma é função pura de formatação e a outra é cor de componente, ambas cobertas por teste.

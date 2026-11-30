# UI: align active navigation indicator on mobile

## Diagnóstico inicial
O item ativo é calculado em `src/components/NavegacaoApp.tsx` via `aria-current='page'`. Os estilos de navegação estão em `src/app/globals.css`; os links têm altura mínima, padding e radius, com regras responsivas próprias. A faixa desalinhada deve ser corrigida no indicador/contêiner responsivo, não alterando a lógica de rota.

## Arquivos envolvidos
- `src/components/NavegacaoApp.tsx`
- `src/app/globals.css`
- testes de navegação responsiva

## Plano
Investigar largura/altura real do link, alinhamento do pseudo-elemento indicador, scroll/overflow horizontal e mudanças de fonte/idioma. Corrigir com posicionamento relativo ao próprio link, sem deslocamento por texto ou escala de ícone.

## Estado
Implementado e medido em 30/11/2026. A `main` **não tinha** indicador no item ativo: o estado vinha só de borda, fundo e cor (`globals.css`, `.app-nav-link[aria-current='page']`). Esta branch adiciona uma barra de 2 px ancorada ao próprio link por `::after`, com `inset-inline-start: 50%` e `translateX(-50%)`, sem posição absoluta relativa à barra de navegação.

## Verificação
Build de produção (`next start`, porta 3010) e Chromium via CDP. Como o grupo `(app)` exige sessão e o ambiente não tem `DATABASE_URL`, a barra de navegação foi injetada no `/login` com as mesmas classes e o mesmo markup de `NavegacaoApp.tsx`; o CSS é o compilado da branch.

- Centro do indicador vs. centro do link: 390 px → 58,031 vs 58,039 (Δ 0,008 px); 1440 px → 830,62497 vs 830,625 (Δ 0,00003 px).
- Rótulo longo ("Configurações da Conta e Preferências", link de 279,67 px): Δ 1,0 px, que é exatamente a borda transparente de 1 px, não o texto — o centro continua no link, não na largura do rótulo.
- Pixels renderizados: 2 linhas (y 106–107 em 390/320 px; y 61–62 em 1440 px), 17–18 px de largura na cor `--brand` (`rgb(15,118,110)` no claro, `rgb(45,212,191)` no escuro).
- 320 px: sem overflow horizontal da página (`scrollWidth = clientWidth`); a navegação já rolava horizontalmente na `main` (`overflow-x: auto`), comportamento preservado.
- O indicador é reforço visual; o estado ativo continua legível por borda, fundo e cor, então nada depende só da barra.

## Correção de teste encontrada no caminho
O CI desta branch falhava de forma intermitente com `window is not defined`. Causa: `@testing-library/react` só registra a limpeza automática quando existe `afterEach` global, e o Vitest roda com `globals: false`. `tests/setup.ts` passa a desmontar os componentes após cada teste e `tests/limpeza-componentes.test.tsx` cobre a regressão.

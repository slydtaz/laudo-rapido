# LaudoRápido · Especificação de migração visual do Doop

**Status:** em andamento, não concluído  
**Branch de continuidade:** design/doop-continuity  
**PR de continuidade:** https://github.com/slydtaz/laudo-rapido/pull/32  
**Fonte de verdade visual:** https://doop.design/c/K1Vp6nQmX4  
**Aplicação:** slydtaz/laudo-rapido

## 1. Objetivo

Adotar a linguagem visual do canvas Doop como identidade principal de toda a aplicação LaudoRápido, preservando a funcionalidade real já existente. O resultado deve ser uma interface nativa de Next.js, não um iframe ou uma coleção de HTMLs isolados.

O Doop é a referência de apresentação, layout, hierarquia, tipografia, cores, superfícies, estados e microinterações. A aplicação continua sendo a fonte de verdade para rotas, permissões, formulários, dados, sincronização offline, PDFs, APIs e regras de negócio.

## 2. Abordagem escolhida

Reconstruir os frames do Doop como componentes React/Next.js reutilizáveis, adaptando o HTML/CSS de referência à estrutura da aplicação.

Não usar iframe como implementação final. Não copiar HTML inteiro para dentro de páginas sem componentização. Não duplicar estado, validação, autorização ou chamadas de API.

A reconstrução deve preservar:
- rotas reais e navegação do Next.js;
- autenticação, autorização e isolamento por empresa/tenant;
- formulários e validações existentes;
- fila offline, IndexedDB e sincronização;
- fotos, assinaturas e geração/entrega de PDF;
- conteúdo jurídico real;
- preferências atuais de tema, idioma, movimento e tamanho de texto.

## 3. Contexto técnico confirmado no repositório

- Framework: Next.js 15.
- UI: React 19 e TypeScript 5.7.
- Estilização: Tailwind CSS 4.3 e CSS global em src/app/globals.css.
- Gerenciador: pnpm 9.15.
- Testes: Vitest e Testing Library.
- Build: pnpm build.
- Testes: pnpm test.
- Fontes locais atuais: Sora e DM Sans.
- O tema atual ainda é teal/âmbar em src/app/globals.css; não afirmar que a migração para ultravioleta já ocorreu.
- A preferência de tema e movimento já é aplicada antes da primeira pintura em src/app/layout.tsx.
- ProvedorPreferencias mantém tema, idioma, movimento e tamanho de texto.
- NavegacaoApp é atualmente uma topbar compartilhada, não a sidebar persistente do Doop.
- Existe um componente Skeleton genérico em src/components/Skeleton.tsx. Os skeletons por página ainda precisam ser construídos.
- O grupo autenticado está em src/app/(app)/layout.tsx e valida acesso no servidor antes de renderizar NavegacaoApp.

## 4. Referência visual Doop

Canvas: https://doop.design/c/K1Vp6nQmX4

Frames:
| ID | Nome | Dimensão | Status |
|---|---|---:|---|
| SFajPAZLGX | 01 · Admin console | 1280×1050 | draft |
| cxluCAclMG | 02 · Home do técnico | 1280×900 | draft |
| hXQqRrbyf5 | 03 · Admin console mobile | 390×1607 | draft |
| BYPsqDVYtc | 04 · Técnico mobile | 390×844 | draft |
| wkao8sExYz | 05 · Documentos legais | 1280×900 | draft |
| ydyt0SZ9Ik | 06 · Documentos legais mobile | 390×844 | draft |
| hUZq-41DWD | IconButton | 480×240 | draft |

Todos devem continuar em draft até aprovação humana explícita.

### 4.1 Direção de arte

- Grafite industrial como base.
- Ultravioleta como acento primário, sem transformar a interface em uma tela roxa uniforme.
- Superfícies separadas visualmente, bordas sutis de 1px e raio entre 12 e 16px.
- Sem glassmorphism excessivo.
- Sem arco-íris, emojis como ícones ou cards decorativos sem função.
- Sidebar persistente no desktop; navegação compacta e legível no mobile.
- Cards e métricas organizados para leitura operacional.
- O gradiente ambiente deve ser perceptível, discreto e não disputar atenção com dados e ações.

### 4.2 Tokens-alvo

| Token conceitual | Dark | Light |
|---|---|---|
| Ground | #0B0C10 | #F5F6F8 |
| Surface | #13151C | #FFFFFF |
| Raised surface | #1A1D27 | #FFFFFF |
| Primary text | #F4F5F8 | #171923 |
| Secondary text | #A0A5B3 | #626879 |
| Primary accent | #9B8CFF | #7664E8 |
| Deep accent | #7664E8 | #6856D6 |
| Positive | #39B982 | #238A62 |
| Warning | #E6A94F | #A86A16 |
| Critical | #E56C78 | #C74E5C |

Os valores light de estados são uma proposta de implementação e devem passar por contraste real antes de serem aceitos. Preferir aliases semânticos e tokens CSS em vez de cores repetidas em componentes.

A tipografia de referência é Manrope para títulos e DM Sans para corpo. O repositório já possui Sora e DM Sans locais. A migração para Manrope deve usar arquivo local licenciado (SIL Open Font License), com verificação de licença e build; não introduzir dependência de Google Fonts em runtime nem requisição externa desnecessária. Se Manrope não puder ser incorporada corretamente, registrar a limitação e não alegar fidelidade tipográfica completa.

## 5. Rotas reais e páginas

A árvore do main confirmou as seguintes páginas:

### Área autenticada
- src/app/(app)/page.tsx — início do técnico, rota pública do grupo autenticado: /
- src/app/(app)/visitas/page.tsx — histórico de visitas/laudos.
- src/app/(app)/visitas/nova/page.tsx — registrar nova visita.
- src/app/(app)/configuracoes/page.tsx — configurações.
- src/app/(app)/conta/page.tsx — conta e perfil.
- src/app/(app)/planos/page.tsx — planos.
- src/app/(app)/o/[token]/page.tsx — página de entrega pública do laudo no grupo atual; confirmar a intenção de exposição pública antes de alterar o shell.

### Área pública
- src/app/(publico)/login/page.tsx
- src/app/(publico)/registro/page.tsx (a rota está em src/app/registro/page.tsx)
- src/app/(publico)/esqueci-senha/page.tsx
- src/app/(publico)/redefinir-senha/page.tsx
- src/app/(publico)/verificar-email/page.tsx
- src/app/(publico)/offline/page.tsx
- src/app/(publico)/em-desenvolvimento/page.tsx
- src/app/(publico)/privacidade/page.tsx
- src/app/(publico)/termos/page.tsx
- src/app/(publico)/cookies/page.tsx

### Área administrativa em PR separado
- A rota /admin e seu console de observabilidade estão no PR #30, não no main atual.
- O frame SFajPAZLGX do Doop é uma visão geral demonstrativa de operação; não deve ser declarado idêntico à rota de observabilidade do PR #30.
- O PR #30 não implementa telemetria, API administrativa ou bloqueio real. Os dados e eventos nele são sintéticos.

Não criar páginas duplicadas antes de conferir a árvore do branch-base e o estado dos PRs relacionados.

## 6. Navegação e regra de rota ativa

Regra obrigatória: a rota mais específica vence.

Para cada item de navegação:
1. Normalizar a barra final, preservando a raiz.
2. Aceitar correspondência exata ou prefixo seguido por limite de segmento.
3. Entre várias correspondências, selecionar o caminho correspondente mais longo.
4. Aplicar .active e aria-current="page" somente ao vencedor.
5. Não ativar rota-pai e rota-filha ao mesmo tempo.

Caso obrigatório: em /visitas/nova, somente o item Registrar nova visita está ativo. Histórico de laudos não pode ficar ativo simultaneamente.

Casos de teste:
- /visitas/nova → /visitas/nova.
- /visitas/nova/ → /visitas/nova.
- /visitas/visita-123 → /visitas.
- /visitas-arquivadas → nenhum item /visitas ativo.
- /privacidade → nenhum item da navegação autenticada ativo.

Não usar includes() nem startsWith() sem fronteira de segmento. Breadcrumbs e título da página devem acompanhar a rota atual.

## 7. AppShell e componentes globais

Construir uma estrutura compartilhada:
- AppShell para a área autenticada.
- Sidebar desktop persistente, com grupos de navegação e item ativo único.
- Navegação mobile compacta, sem overflow horizontal e com rótulos acessíveis.
- Topbar para contexto, ações globais, tema, idioma e FX.
- Breadcrumbs derivados da rota.
- Containers com larguras e espaçamentos consistentes.
- Área de conteúdo independente da navegação.

Componentes reutilizáveis:
- PrimaryButton, SecondaryButton, GhostButton e DangerButton.
- IconButton com rótulo acessível e alvo mínimo de 44×44.
- SurfaceCard, MetricCard e StatusBadge.
- DataTable e FilterBar.
- Tabs com teclado e ARIA.
- FormField, Stepper e grupos de validação.
- Modal, Popover, Toast.
- EmptyState, ErrorState e skeletons por página.
- Timeline e painel de detalhe.

Não transformar todos os elementos em componentes abstratos sem necessidade. Componentizar padrões repetidos e manter componentes de domínio perto das páginas que os utilizam.

## 8. Efeito global de borda luminosa dos botões

### Comportamento desejado
- Borda metálica/iridescente, estreita e colorida.
- Brilho de baixa intensidade que acompanha a borda.
- Variação lenta e contínua de ângulo e tonalidade, derivada dos tokens de marca e acento.
- Hover acelera discretamente o movimento e aumenta a luminosidade.
- Sem arco-íris completo ou flashes.
- Primary, soft, ghost e danger devem manter a semântica e o contraste do próprio botão.
- Foco por teclado mantém outline evidente.
- Botões desabilitados não animam nem emitem brilho.
- Movimento reduzido do sistema e preferência interna devem suspender animações; a borda pode permanecer estática.

### Implementação iniciada nesta branch
- src/app/button-effects.css contém o efeito com @property, conic-gradient, keyframes, variantes e regras de movimento reduzido.
- src/app/globals.css importa o arquivo.
- tests/button-effects.test.ts define os requisitos básicos.
- Este efeito ainda usa tokens da paleta atual do código. Quando a migração de tokens Doop for feita, a borda deve passar automaticamente a usar ultravioleta e acentos do novo sistema.
- A implementação ainda precisa de validação visual em navegador real e de execução de testes/build.

### Critérios de qualidade
- Não animar continuamente box-shadow com valores caros; priorizar o ângulo do gradiente e propriedades de baixo custo.
- Testar navegadores sem suporte a @property: o gradiente deve degradar para borda estática sem quebrar o layout.
- Confirmar que :disabled e aria-disabled não herdam hover/active.
- Confirmar que a borda não altera dimensões nem causa layout shift.

## 9. Animações e efeitos

- Gradiente ambiente em duas ou três camadas radiais, usando transform e opacity.
- Animação lenta e não intrusiva; hero pode ter destaque um pouco maior.
- Cards interativos com elevação curta e borda sutil.
- Tabs com indicador de seleção discreto.
- Popovers e modais com fade e pequeno deslocamento/escala.
- Entrada de conteúdo curta e consistente; evitar animar cada elemento em cascata.
- Transições de rota apenas quando a infraestrutura de navegação suportar sem atrasar fluxos.
- Evitar vídeo de fundo, blur pesado e animações de propriedades de layout.
- Respeitar prefers-reduced-motion e data-motion="reduzido".
- Quando o estado FX estiver desligado, retirar gradientes animados e brilhos decorativos, sem remover contraste, foco ou indicadores funcionais.

Não adicionar bibliotecas de animação sem provar que CSS nativo é insuficiente.

## 10. Skeletons e estados

Usar o Skeleton compartilhado como primitiva, não como uma tela única repetida.

Cada página dinâmica recebe skeleton que imita sua estrutura:
- Home: hero, CTA e duas métricas locais.
- Histórico: barra de pesquisa, filtros e linhas de tabela.
- Nova visita: stepper, campos e áreas de foto/assinatura existentes.
- Detalhe de visita/laudo: cabeçalho, metadados, blocos de conteúdo e evidências.
- Conta: perfil e formulários.
- Configurações: grupos de preferência.
- Planos: cartões e comparação que corresponda ao produto real.
- Admin: métricas, gráficos, tabela e atividades, apenas se #30 for integrado.
- Documentos legais: tabs persistentes e blocos de texto.
- Autenticação: card de login e campos do formulário.
- Entrega pública: estrutura do documento.

Estados separados:
- loading;
- empty;
- error com recuperação explícita;
- sucesso;
- sem permissão;
- offline/sincronização pendente, quando fizer sentido.

A falha de sessão ou IndexedDB não pode ser convertida silenciosamente em zero. Métrica local igual a zero é diferente de falha de leitura.

Skeletons devem preservar altura e largura aproximadas para evitar layout shift. Shimmer usa transform e uma camada de brilho; desativar shimmer em movimento reduzido.

## 11. Conteúdo e comportamento por área

### Técnico
- Home deve ter uma ação principal dominante.
- Preservar as duas métricas locais: visitas pendentes de envio e laudos entregues neste aparelho.
- Histórico deve manter pesquisa, filtros e identificação/status.
- Nova visita deve preservar todo o formulário, validações, fotos, assinatura, rascunho e fila offline atuais.
- Detalhe da visita deve refletir status e dados existentes, sem inventar estados ou ações.
- Desempenho só pode mostrar métricas sustentadas por dados reais.

### Administração
- Integrar visualmente o PR #30 sem transformar fixtures em telemetria real.
- Manter dados explicitamente demonstrativos até existir fonte autorizada.
- Não habilitar ações de bloqueio, scanner, auditoria ou refresh sem backend e permissões reais.
- O Admin requer autorização administrativa server-side própria; o gate atual de usuário autenticado não é equivalente a RBAC.

### Páginas públicas e conta
- Login, registro e recuperação devem conservar fluxos e mensagens reais.
- Preferências de idioma precisam continuar cobrindo pt-BR, en, es, fr e de, sem rótulos novos sem tradução.
- Páginas legais devem reutilizar o conteúdo de src/lib/legal/conteudo.ts.
- Privacidade, Termos e Cookies devem estar ligados por tabs persistentes, inclusive durante a rolagem.
- Não substituir conteúdo jurídico real por texto demonstrativo dos frames Doop.
- Não mudar vigência, bases legais, cookies, tratamento de dados ou canais de titular como parte de mera mudança estética.

## 12. PRs e dependências existentes

Verificar estado atualizado antes de cada integração:
- #30 — console Admin/observabilidade, draft, UI demonstrativa.
- #31 — clareza da Home do técnico, draft.
- #14 — indicador de navegação mobile, draft.
- #16 — consistência de tema e idioma, draft.
- #13 — encerrada sem merge; a investigação registrou que o gradiente atual já era visível. Não reabrir nem duplicar sem nova evidência.
- #1 — merged; já introduziu navegação, gradientes ambientes e acabamento anterior.

Não duplicar o escopo de #30, #31, #14 ou #16. Os PRs #30 e #31 possuem conflito conhecido em src/app/globals.css quando integrados em conjunto. Resolver os conflitos deliberadamente, preservando os testes dos dois, em vez de fazer merge automático.

A branch design/integration-preview está muito à frente de main e contém integração de PRs anteriores. Não usá-la como base deste PR de continuidade; ela é referência de revisão, não substitui main.

## 13. Acessibilidade e responsividade

- Mínimo de 44×44 CSS px para controles de toque.
- Foco de teclado claramente visível.
- Contraste mínimo AA para texto; revisar cores de status em ambos os temas.
- Nunca comunicar estado somente por cor.
- Labels reais para campos, erro associado ao campo e mensagens de status acessíveis.
- Tabelas mobile preservam identificação do registro e status; demais colunas podem virar detalhe ou rolagem local quando necessário.
- Viewports de validação: 320, 360, 390, 768, 1024, 1280 e 1440px.
- Sem overflow horizontal de página.
- Tabs com setas, Home/End e aria-selected/aria-controls.
- Respeitar leitores de tela e preferência de movimento reduzido.

## 14. Segurança, dados e compliance

- O redesign não autoriza alteração em autenticação, banco, API, autorização, uploads ou sync.
- Não confiar em dados/flags enviados pelo navegador para autorizar ações.
- Não inventar dados, integrações, depoimentos, métricas ou status.
- Dados de demonstração devem ser rotulados como tais.
- Mudanças que afetem dados pessoais, cookies, autenticação, retenção ou texto legal exigem seguir integralmente AGENTS.md, atualizar conteudo.ts e docs/compliance quando aplicável, atualizar VIGENCIA e testes, e rodar pnpm test e pnpm build.
- Conteúdo legal existente é canônico; o layout pode mudar, mas seu significado não pode ser reescrito por inferência.
- Não versionar segredos ou valores de variáveis de ambiente.

## 15. Critérios de aceite global

1. Todos os frames aprovados visualmente e reproduzidos como componentes nativos.
2. Tokens Doop centralizados e usados no produto inteiro.
3. Desktop e mobile com navegação funcional e item ativo único.
4. Cada rota real preserva seu comportamento anterior.
5. Botões com borda luminosa sutil e acessível; reduzida e desabilitada sem animação.
6. Gradientes animados discretos e reais, não vídeos.
7. Skeleton específico para cada página dinâmica.
8. Estados loading/empty/error/success tratados honestamente.
9. Tema claro/escuro, FX e idiomas consistentes.
10. Sem overflow horizontal e com alvos de toque adequados.
11. Testes de regressão e build aprovados.
12. Nenhuma alteração não commitada do usuário perdida.
13. Nenhum merge/deploy sem autorização explícita.

## 16. Protocolo de continuidade obrigatória

Quando o usuário disser "continua o trabalho do PR #32":

1. Abrir o PR #32 e verificar estado, branch, head SHA, checks, comentários e arquivos alterados.
2. Ler este documento e docs/superpowers/plans/2026-12-01-doop-design-migration.md antes de agir.
3. Inspecionar a árvore e o estado local. Se houver arquivos modificados ou não rastreados, preservá-los; nunca executar reset, clean, checkout destrutivo ou sobrescrever trabalho local.
4. Consultar #30, #31, #14 e #16 novamente para verificar se foram atualizados, fechados ou integrados.
5. Confirmar os frames Doop e usar screenshots somente dos frames necessários; não abrir todos os frames/HTMLs pesados sem necessidade.
6. Retomar da primeira tarefa não concluída no plano, atualizando este documento com o que foi feito, evidência e pendências.
7. Aplicar TDD em mudança funcional e executar validação real antes de declarar sucesso.
8. Não fazer merge ou deploy sem autorização humana.

## 17. Estado registrado nesta rodada

### Feito nesta branch
- Criada branch design/doop-continuity a partir de main.
- Adicionado teste inicial do efeito de borda em tests/button-effects.test.ts.
- Criado src/app/button-effects.css com borda metálica animada por conic-gradient e @property, variantes de botão, estados disabled, hover, foco e movimento reduzido.
- Importado src/app/button-effects.css em src/app/layout.tsx, depois de src/app/globals.css, para que as regras do efeito prevaleçam na cascata.
- Adicionado teste de regra de rota mais específica em tests/rota-ativa.test.ts.
- Criado src/lib/navegacao/rota-ativa.ts e integrado em src/components/NavegacaoApp.tsx. /visitas/nova ganha de /visitas; o matcher respeita limite de segmento.

### Não verificado ainda
- CI remoto passou nos heads intermediários ef36c5d, 4dcbc5d, 94b8eff e cc3a43f. A execução para o head atual 69a0197 estava em andamento no momento da última consulta; conferir o check atual antes de continuar.
- Nenhum build/teste foi executado localmente nesta sessão.
- O efeito ainda não foi medido visualmente em browser real nem em múltiplos navegadores.
- A paleta principal continua sendo a atual até a fase de migração de tokens Doop.

### Ainda não feito
- Migração global de cores/tipografia para Doop.
- AppShell com sidebar desktop e navegação mobile do canvas.
- Implementação do restante das páginas.
- Skeleton específico de cada página.
- Transições de rota e microinterações globais.
- Screenshots da aplicação real e auditoria completa de acessibilidade.
- Integração/revisão dos PRs anteriores.

Este documento deve ser atualizado ao final de cada continuação, sem apagar o histórico anterior.

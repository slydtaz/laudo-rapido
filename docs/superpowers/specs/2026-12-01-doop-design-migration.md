# LaudoRápido · Especificação de migração visual do Doop

**Status:** em andamento, não concluído  
**Branch de continuidade:** design/doop-continuity  
**PR de continuidade:** https://github.com/slydtaz/laudo-rapido/pull/32  
**Fonte de verdade visual:** https://doop.design/c/K1Vp6nQmX4  
**Aplicação:** slydtaz/laudo-rapido

## 1. Objetivo

O canvas Doop deve representar o **site LaudoRápido completo**, página por página, e não apenas servir como referência estética para alguns componentes. A entrega principal desta frente é um protótipo integral navegável/inspecionável no Doop, cobrindo todas as rotas reais atuais, suas variantes desktop e mobile e os estados funcionais relevantes.

Somente depois de o canvas cobrir o produto inteiro, ser revisado e aprovado pelo usuário, a implementação deve reproduzir o desenho completo no código Next.js/React. O código continua sendo a fonte de verdade para rotas, permissões, formulários, dados, sincronização offline, PDFs, APIs e regras de negócio. O Doop define a experiência visual e a disposição integral das telas.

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


## 18. Correção de escopo confirmada pelo usuário

O usuário esclareceu que não deseja apenas aplicar cores, tipografia e componentes Doop sobre páginas que continuem com a composição anterior. O que ele quer é que o **próprio canvas Doop seja o desenho completo do site atual**.

Consequências obrigatórias:
1. O canvas precisa conter uma tela própria para cada rota real do produto, ou documentar de forma explícita a reutilização de um mesmo template quando isso fizer sentido.
2. Cada tela precisa ter composição desktop e mobile. Uma tela desktop não prova que a versão mobile está desenhada.
3. Fluxos públicos, área autenticada, entrega pública de laudo e telas de contingência também fazem parte do site completo.
4. Estados de loading, vazio, erro, sucesso, token inválido/ausente, offline e acesso restrito devem ser desenhados quando existirem no comportamento real.
5. Dados demonstrativos devem ser identificados como demonstração. Não representar métricas ou conteúdo inventado como se fossem dados reais.
6. Não iniciar a reconstrução integral do frontend no código antes de a cobertura do canvas estar completa e o usuário ter revisado/aprovado os frames.
7. Os frames atuais continuam Draft. Nenhum frame foi aprovado em nome do usuário.

## 19. Inventário real de rotas do main

Rotas autenticadas/da aplicação:
- `/` — Home do técnico.
- `/visitas` — histórico de visitas/laudos.
- `/visitas/nova` — captura de nova visita.
- `/configuracoes` — preferências e conteúdo do aplicativo.
- `/conta` — perfil e credenciais.
- `/planos` — catálogo de planos e preços de referência.
- `/o/[token]` — entrega do laudo por token. Apesar de estar dentro do route group `(app)`, a experiência da entrega é desenhada como visualização de destinatário, sem navegação do técnico.

Rotas públicas:
- `/login`.
- `/registro` — rota de registro protegida por `exigirAcesso`; não é cadastro público livre.
- `/esqueci-senha`.
- `/redefinir-senha`.
- `/verificar-email`.
- `/offline`.
- `/em-desenvolvimento`.
- `/privacidade`.
- `/termos`.
- `/cookies`.

O console `/admin` está no PR #30, não no main atual. O frame Admin existente no canvas é uma proposta relacionada a esse PR, não prova que a rota já existe na versão integrada.

Não foi identificada uma rota separada de detalhe de visita além da experiência pública de entrega por token. Não inventar uma rota de detalhe para preencher o canvas.

## 20. Cobertura atual do canvas Doop

Canvas: https://doop.design/c/K1Vp6nQmX4

Páginas:
- `K1Vp6nQmX4:page1` — Admin e Técnico.
- `produto-tecnico-2026` — Produto · Área técnica.
- `produto-publico-2026` — Produto · Área pública.
- `produto-mobile-2026` — Produto · Mobile.
- `page-mx5a8pd2` — Components.

### Frames originais já existentes
| Frame | Conteúdo | Dimensão | Observação |
|---|---|---:|---|
| SFajPAZLGX | Admin console | 1280×1050 | Relacionado ao PR #30; draft, rota /admin ainda não está no main |
| cxluCAclMG | Home do técnico | 1280×900 | Home desktop |
| hXQqRrbyf5 | Admin console mobile | 390×1607 | Relacionado ao PR #30 |
| BYPsqDVYtc | Home do técnico mobile | 390×844 | Home mobile |
| wkao8sExYz | Documentos legais | 1280×900 | Template de Privacidade/Termos/Cookies |
| ydyt0SZ9Ik | Documentos legais mobile | 390×844 | Template mobile dos documentos |
| hUZq-41DWD | IconButton | 480×240 | Componente global |

### Frames novos de desktop criados nesta rodada
| Frame | Rota/escopo | ID | Revisão visual |
|---|---|---|---|
| 07 · Histórico de laudos | /visitas | sNAr7LwUJ4 | Screenshot revisado |
| 08 · Registrar nova visita | /visitas/nova | g0vwn2DIXR | Screenshot revisado; assinatura vazia e fila demo identificada |
| 09 · Configurações | /configuracoes | snbGggdZt1 | Screenshot revisado |
| 10 · Minha conta | /conta | zc4vmScX5o | Screenshot revisado; valores demonstrativos identificados |
| 11 · Planos | /planos | FctcAyf2DM | Screenshot revisado; cópia ajustada para respeitar catálogo |
| 12 · Entrega do laudo por link | /o/[token] | 3mdgNoPvDY | Screenshot revisado com fotos de referência Pexels |
| 13 · Login | /login | PuloQnRoAF | Screenshot revisado; atalho para /esqueci-senha proposto |
| 14 · Registro autorizado | /registro | RoEosxBFm6 | Screenshot revisado; registra que a rota é restrita |
| 15 · Esqueci minha senha | /esqueci-senha | N0J5igTXE1 | Screenshot revisado; resposta genérica e caixa demo separada |
| 16 · Redefinir senha | /redefinir-senha | cdMTbbOFKA | Screenshot revisado; validade, mismatch e sucesso |
| 17 · Verificar e-mail | /verificar-email | ZReP4_VXhD | Screenshot revisado; estados de token e reenvio |
| 18 · Sem conexão | /offline | lSVG47eGQ6 | Screenshot revisado |
| 19 · Aplicativo em desenvolvimento | /em-desenvolvimento | n0kxugCQN- | Screenshot revisado |

### Frames mobile criados nesta rodada
| Frame | Rota/escopo | ID | Revisão visual |
|---|---|---|---|
| 20 · Histórico de laudos mobile | /visitas | zviRSx_Xmx | Screenshot revisado |
| 21 · Nova visita mobile | /visitas/nova | HWIut9pkgu | Screenshot revisado; conteúdo continua por rolagem |
| 22 · Configurações mobile | /configuracoes | SydhfOISG2 | Screenshot revisado |
| 23 · Minha conta mobile | /conta | VqhRMJiV9E | Screenshot revisado |
| 24 · Planos mobile | /planos | dV3RM3cnVM | Screenshot revisado; cards empilhados |
| 25 · Login mobile | /login | l96K5DGSc8 | Screenshot revisado; acesso à recuperação incluído |
| 26 · Registro autorizado mobile | /registro | oiE7E31PQr | Screenshot revisado |
| 27 · Esqueci senha mobile | /esqueci-senha | o2dSUjS9uQ | Screenshot revisado |
| 28 · Redefinir senha mobile | /redefinir-senha | niXjZ9qrVf | Screenshot revisado |
| 29 · Verificar e-mail mobile | /verificar-email | 2-OF9qaqHw | Screenshot revisado |
| 30 · Entrega do laudo mobile | /o/[token] | VUXNYb8NI9 | Frame criado; screenshot falhou na ferramenta Doop e ainda não foi revisado |

### Pendências de cobertura mobile
- [ ] Criar e revisar /offline mobile.
- [ ] Criar e revisar /em-desenvolvimento mobile.
- [ ] Repetir screenshot/revisão de /o/[token] mobile (VUXNYb8NI9).
- [ ] Conferir se os frames mobile Home, Admin e documentos legais ainda correspondem à intenção do produto atual.
- [ ] Avaliar se login/registro/recuperação precisam de estados alternativos em frames separados ou se os painéis de estados já desenhados são suficientes.

Todas as telas novas permanecem Draft.

## 21. Pontos de fidelidade funcional encontrados

- A rota `/registro` passa por `exigirAcesso`; não mostrar como signup público irrestrito.
- O formulário de login da main tinha rota de recuperação disponível, mas não tinha link visível para ela. O canvas propõe adicionar "Esqueceu sua senha?" para tornar o fluxo descobrível; isso é uma melhoria de UX proposta e precisa ser incluída no código apenas após a revisão do usuário.
- A resposta de `/esqueci-senha` é genérica para todos os endereços. Não revelar se um e-mail está cadastrado.
- `/redefinir-senha` exige token, senha com mínimo de oito caracteres e confirmação igual.
- `/verificar-email` diferencia carregando, sucesso, token ausente e erro; o token é de uso único.
- `/visitas/nova` é um formulário único com cliente, tipo, modelo opcional, observações, fotos, assinatura e fila offline; não redesenhar como wizard sem decisão de produto.
- `/conta` permite alterar nome/empresa; e-mail é apenas leitura. A alteração de senha depende do provedor.
- `/configuracoes` tem tema claro/escuro/sistema, tamanho texto normal/grande/extra, idioma pt-BR/en/es/fr/de, movimento completo/reduzido, sincronização automática e edição limitada de conteúdo. Preços e avisos legais não são editáveis por esse editor.
- `/planos` mostra Gratuito, Pro (R$ 29,90), Equipe (R$ 79,90) e Enterprise sob consulta. Os valores são referência e não há cobrança nesta versão. Não inventar funcionalidades ou prometer contratação.
- `/o/[token]` deve preservar o token opaco, o download/visualização do PDF e o aviso de compartilhamento do link.
- Métricas e registros de exemplos em protótipos precisam estar rotulados como demonstrativos.
- A entrega pública de laudo não deve herdar a navegação do técnico.

## 22. Regra para iniciar a implementação integral no código

A migração integral das páginas no código só deve começar depois de:
1. Todas as rotas listadas em §19 terem frame desktop ou justificativa explícita de template compartilhado.
2. As mesmas rotas terem cobertura mobile relevante, com especial atenção às páginas de formulário e de entrega.
3. Os estados funcionais relevantes estarem desenhados.
4. O usuário revisar e aprovar explicitamente o canvas.
5. O inventário de PRs dependentes (#30, #31, #14 e #16) ter sido atualizado.

Antes disso, podem ser feitas melhorias isoladas já registradas na branch (efeito de borda dos botões e resolver de rota), mas não declarar o redesign completo implementado.


## 23. Atualização adicional de cobertura mobile

Depois da atualização anterior do inventário, foram criados:
- `31 · Sem conexão · mobile` — frame `g7qhE5zlVN`, rota `/offline`, 390×844, Draft.
- `32 · Aplicativo em desenvolvimento · mobile` — frame `TjYVPnouz4`, rota `/em-desenvolvimento`, 390×844, Draft.

A cobertura mobile agora possui uma proposta de frame para cada rota do main, incluindo páginas públicas, área técnica, entrega por token e documentos legais. A revisão por screenshot ainda não está concluída para:
- `VUXNYb8NI9` — Entrega do laudo mobile.
- `g7qhE5zlVN` — Sem conexão mobile.
- `TjYVPnouz4` — Aplicativo em desenvolvimento mobile.

O renderer Doop retornou "renderer busy" e erros internos repetidos durante essas capturas. Os frames estão salvos, mas não devem ser considerados visualmente revisados até que a captura seja feita com sucesso.

### Estado global do canvas
- 32 frames no canvas no momento desta atualização.
- Todas as telas mantidas em Draft.
- O frame Admin ainda corresponde ao escopo do PR #30, que não está integrado ao main.
- O projeto ainda não teve todas as telas do canvas aprovadas pelo usuário.
- Nenhuma reconstrução integral das páginas foi iniciada no código.


## 24. QA visual dos últimos frames mobile — 2026-12-02

A ferramenta de screenshot do Doop ficou temporariamente indisponível, mas voltou a responder. As capturas agora foram realizadas e revisadas para:
- `g7qhE5zlVN` — Sem conexão mobile: fit, hierarquia, contraste, mensagem de preservação local e rodapé revisados.
- `TjYVPnouz4` — Aplicativo em desenvolvimento mobile: fit, hierarquia, status e rodapé revisados.
- `VUXNYb8NI9` — Entrega do laudo mobile: PDF e imagens visíveis; botão “Baixar PDF” foi corrigido de 32px para 44px e a captura final foi revisada.

As três capturas passaram a fazer parte da revisão visual desta rodada. Isso não significa que o canvas inteiro foi aprovado: as telas antigas mobile de Home, Admin e documentos legais ainda precisam ser comparadas com a intenção atual do produto e o usuário ainda precisa revisar o conjunto completo.

## 25. Próximo gate

1. Conferir os frames originais mobile de Home, Admin e documentos legais.
2. Conferir visualmente o frame Admin desktop e o conteúdo demonstrativo versus o PR #30.
3. Revisar a consistência entre todas as páginas, navegação, breadcrumbs, estados e popovers globais.
4. Apresentar o canvas integral ao usuário e aguardar aprovação explícita.
5. Só depois dessa aprovação iniciar a reconstrução integral do frontend em Next.js.


## 26. Fidelidade das telas legais e revisão do shell público — 2026-12-02

As páginas legais tinham placeholders apesar de o código já conter os documentos completos. Os frames originais desktop e mobile foram atualizados para usar o conteúdo de `src/lib/legal/conteudo.ts`:
- Política de Privacidade: as 14 seções e seus parágrafos atuais, incluindo controlador/canal, dados, bases legais, operadores, transferências, retenção, direitos, segurança, incidentes, crianças e valor do PDF.
- Termos de Uso: as 9 seções atuais, inclusive acesso restrito, limites e ausência de cobrança.
- Política de Cookies: as 6 seções atuais, inclusive os cookies `sessao` e `oauth`, localStorage, IndexedDB e ausência de analytics.
- Vigência: 30/11/2026.
- Aviso: a versão em português do Brasil prevalece em caso de divergência.

Também foi corrigida a estrutura das rotas legais:
- Elas são páginas públicas e não devem herdar a sidebar da área autenticada.
- Os frames legais agora usam cabeçalho público, controles globais e navegação em tabs entre as três políticas.
- O conteúdo longo rola dentro da área documental, com tabs persistentes.

### Revisão de frames originais
- `cxluCAclMG` — Home desktop: screenshot revisado; dados demonstrativos identificados.
- `BYPsqDVYtc` — Home mobile: screenshot revisado; dados demonstrativos identificados.
- `SFajPAZLGX` — Admin desktop: screenshot revisado; fixtures identificadas como fictícias e integração real pendente.
- `hXQqRrbyf5` — Admin mobile: screenshot revisado; mesma ressalva de dados fictícios.
- `wkao8sExYz` — documentos legais desktop: revisado depois da correção do conteúdo e shell público.
- `ydyt0SZ9Ik` — documentos legais mobile: revisado depois da correção do conteúdo e shell público.

### Inconsistência de navegação identificada
A implementação atual de `NavegacaoApp.tsx` tem cinco links de navegação: Nova visita, Histórico, Configurações, Conta e Planos; a marca aponta para Home (/). Alguns frames técnicos ainda têm itens não correspondentes ao código, como “Meu desempenho” ou “Visão geral” duplicada, e os frames mobile novos omitem Planos ou adicionam Início à navegação apesar da marca já representar a Home.

A Home desktop foi atualizada para eliminar o item “Meu desempenho”; a marca continua representando a raiz. As tentativas seguintes de edição dos outros frames falharam com erro interno do serviço Doop. Portanto:
- A navegação compartilhada entre todas as telas técnicas **ainda não está padronizada**.
- Não afirmar fidelidade completa da navegação até concluir essa harmonização.
- Na próxima retomada, atualizar os frames técnicos desktop/mobile para exatamente cinco destinos de menu e manter a Home na marca.
- Não usar “Meu desempenho” ou outra rota que não exista no main.

Este bloqueio é de design do canvas, não uma falha de build do código.


## 27. Harmonização da navegação técnica — atualização de markup — 2026-12-02

A navegação foi atualizada nos frames técnicos:
- Home desktop `cxluCAclMG` e Home mobile `BYPsqDVYtc`: removido “Meu desempenho” (não existe no main); os cinco links internos foram adicionados; a marca representa a Home.
- Histórico desktop `sNAr7LwUJ4`, Nova visita `g0vwn2DIXR`, Configurações `snbGggdZt1`, Conta `zc4vmScX5o` e Planos `FctcAyf2DM`: removida a entrada “Visão geral” duplicada e mantidos exatamente os cinco destinos internos; cada tela tem um item ativo.
- Mobile Histórico `zviRSx_Xmx`, Nova visita `HWIut9pkgu`, Configurações `SydhfOISG2`, Conta `VqhRMJiV9E` e Planos `dV3RM3cnVM`: os cinco destinos estão presentes; removido “Início” do menu, pois a marca representa a Home; estado ativo ajustado por rota.
- Admin permanece em navegação própria do PR #30, fora do main.
- Documentos legais permanecem no shell público e não herdam menu de técnico.

**Limitação de QA:** as chamadas de screenshot do Doop falharam após essas últimas edições de navegação. O markup está salvo, mas a revisão visual final da mudança ainda está pendente. Não marcar a navegação como visualmente aprovada até recapturar Home desktop/mobile e pelo menos uma tela interna desktop/mobile.


## 28. Navegação final e shell responsivo — atualização — 2026-12-02

A navegação foi harmonizada em desktop e mobile, seguindo o array real de `NavegacaoApp.tsx`:
1. Registrar nova visita — `/visitas/nova`
2. Histórico de laudos — `/visitas`
3. Configurações — `/configuracoes`
4. Minha conta — `/conta`
5. Planos — `/planos`

A marca aponta para `/` (Home), em vez de duplicar a Home como item do menu.

Alterações nos frames:
- Home desktop e mobile usam os cinco destinos reais; “Meu desempenho” foi removido por não existir como rota.
- Home mobile recebeu um shell único: marca, três controles globais (Tema, Efeitos, Idioma) e uma barra de navegação única. A barra lateral com ícones duplicados e o segundo breadcrumb/control group foram retirados da variante móvel.
- O sino de notificações demonstrativo foi removido da Home desktop e mobile porque não há uma rota/ação de notificações no main.
- Frames de páginas internas desktop não mostram mais “Visão geral” duplicada.
- Frames mobile técnicos usam os mesmos cinco rótulos, com o item ativo por rota; os botões/chips têm mínimo de 44px e scroll horizontal restrito ao menu.
- A ordem no desktop foi alinhada a Nova visita → Histórico → Configurações → Conta → Planos.

Capturas pós-edição realizadas:
- Home mobile: screenshot pós-shell/navegação capturado.
- Home desktop: screenshot pós-navegação/remoção de notificações capturado.
- Histórico desktop: screenshot pós-navegação capturado.
- Nova visita mobile e Planos mobile: capturas pós-aumento do alvo de toque para 44px capturadas.

### Controles globais
A Home usa somente Tema, Efeitos e Idioma. Não deve existir sino/área de notificações no protótipo enquanto não houver rota ou ação correspondente no produto. As páginas públicas e técnicas devem manter o mesmo padrão de controle global quando o seu shell os exibir; não criar notificação fictícia.


## Atualização — reconstrução progressiva autorizada pelo usuário (2026-12-02)

O usuário confirmou que o canvas está bom e pediu que as telas sejam importadas para o código em PRs pequenos, com integração aos dados reais. Portanto, o gate anterior de “não iniciar até aprovação completa” foi substituído por uma autorização explícita para começar a migração progressiva. Os frames permanecem Draft no Doop para revisão visual, mas isso não impede a implementação por fatias.

### PRs de implementação empilhados

| PR | Branch | Base | Escopo | Situação |
|---|---|---|---|---|
| [#33](https://github.com/slydtaz/laudo-rapido/pull/33) | `design/doop-app-shell` | `design/doop-continuity` | AppShell, sidebar desktop, nav mobile, topbar, controles globais e tokens | aberto, Draft; testes/build do head `a3d68e2` concluídos com sucesso |
| [#34](https://github.com/slydtaz/laudo-rapido/pull/34) | `design/doop-home-history` | `design/doop-app-shell` | Home técnica e Histórico, usando perfil real, fila local e `GET /api/v1/visitas` | Draft; 53 arquivos/276 testes e build verdes; Preview READY |
| [#35](https://github.com/slydtaz/laudo-rapido/pull/35) | `design/doop-new-visit` | `design/doop-home-history` | Nova visita, preservando fila offline, fotos, assinatura, rascunho e sync | aberto, Draft; correção de i18n no head `52b4867`, CI/Preview pendentes |
| #36 | `design/doop-account-settings-plans` | `design/doop-new-visit` | Conta, Configurações e Planos, com APIs/catálogo atuais | planejado |
| #37 | `design/doop-public-auth` | `design/doop-account-settings-plans` | Login, registro autorizado, recuperação e verificação | planejado |
| #38 | `design/doop-public-delivery-legal` | `design/doop-public-auth` | Entrega por token, documentos legais, offline e estado de desenvolvimento | planejado |

Cada PR deve apontar para a branch do PR anterior, para que o diff contenha apenas a fatia nova. Quando uma base for integrada, os PRs seguintes deverão ser retargetados/reconciliados sem perder commits.

### Regras de fidelidade e dados reais

- Reproduzir o layout, hierarquia, espaçamento, componentes e responsividade dos frames Doop em React/Next.js, não por iframe nem por página estática.
- Nunca importar números ou registros de demonstração dos frames. A Home deve usar perfil e dados reais de IndexedDB vinculados ao tenant da sessão; zero, carregamento e falha de IndexedDB são estados distintos.
- O Histórico deve usar `useVisitas`, `filtrarVisitas` e os DTOs retornados por `GET /api/v1/visitas`; não copiar clientes, quantidades, datas de atualização ou status de amostra.
- Nova visita preserva o fluxo atual de formulário único, IndexedDB, redução de fotos, assinatura e sincronização. Não transformar o formulário em wizard, porque isso não corresponde ao produto.
- Conta, preferências, catálogo de planos, login e legais permanecem ligados às APIs e fontes de verdade existentes.
- Não integrar o console Admin do PR #30 como se estivesse em `main` nem exibir suas fixtures como telemetria real.
- Sem alterações de banco, regras de autenticação, tenant, billing, storage, PDF, privacidade ou retenção por mera migração visual.
- Não fazer merge ou deploy de produção sem pedido explícito.

### Testes e regressões

A mudança recente do middleware no PR #32 passou a mandar visitantes sem sessão para `/login`; o teste `tests/middleware.test.ts` ainda esperava `/em-desenvolvimento`. O teste foi atualizado para o contrato atual, sem mudar o middleware novamente.


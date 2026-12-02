# Plano de execução · Migração visual completa do Doop

Status: em andamento, não concluído.
Branch: design/doop-continuity.
Base: main.
PR: https://github.com/slydtaz/laudo-rapido/pull/32.
Especificação: docs/superpowers/specs/2026-12-01-doop-design-migration.md.

## Regras permanentes

- Doop é a fonte visual; a aplicação é a fonte funcional.
- Reconstruir com componentes nativos Next.js/React. Não usar iframe nem inserir HTML estático como aplicação final.
- Preservar autenticação, autorização, tenant, API, banco, IndexedDB, fila offline, fotos, assinatura e PDF.
- Antes de editar, inspecionar estado local e preservar arquivos modificados/não rastreados.
- Consultar os PRs #30, #31, #14 e #16 para evitar duplicação.
- Usar TDD em mudanças funcionais e validar antes de declarar conclusão.
- Não fazer merge, deploy ou alterações de banco sem autorização explícita.
- Não alegar build/testes aprovados sem evidência atual.

## Dependências conhecidas

| PR | Escopo | Tratamento |
|---|---|---|
| #30 | Console Admin, UI demonstrativa | Reaproveitar; não duplicar |
| #31 | Home técnica e estados locais | Reaproveitar; comparar com Doop |
| #14 | Indicador de navegação mobile | Reaproveitar e integrar com AppShell |
| #16 | Tema/idioma e assinatura | Preservar correções |
| #13 | Investigação de gradientes, encerrada sem merge | Referência; não duplicar sem nova evidência |
| #1 | Navegação e acabamento anterior, merged | Base existente a substituir visualmente sem regressão |

#30 e #31 têm conflito conhecido em src/app/globals.css quando combinados. Integrar sequencialmente, resolvendo o CSS sem perder testes. design/integration-preview está muito à frente de main e não deve ser base desta PR.

## Fase 0 — Inventário e preservação

- [ ] Ler AGENTS.md, arquitetura e compliance.
- [ ] Verificar git status, branch, HEAD e arquivos locais modificados/não rastreados.
- [ ] Preservar trabalho local existente; nunca usar reset/clean ou checkout destrutivo.
- [ ] Inventariar rotas, componentes, APIs, dados e testes.
- [ ] Distinguir páginas no main, páginas apenas em PR e telas ainda inexistentes.
- [ ] Conferir PRs dependentes e conflitos antes de qualquer integração.

Aceite: inventário real e nenhuma alteração do usuário perdida.

## Fase 1 — Tokens e tipografia

Arquivos prováveis: src/app/globals.css, src/app/layout.tsx e src/fonts/.

- [ ] Mapear ground, surface, raised, ink, muted, border, brand, accent e status para tokens semânticos.
- [ ] Implementar dark e light conforme a tabela da especificação.
- [ ] Preservar aliases Tailwind já usados pelas páginas.
- [ ] Migrar títulos para Manrope local, após verificar licença SIL OFL; manter DM Sans no corpo.
- [ ] Evitar Google Fonts remoto em runtime.
- [ ] Preservar tema/movimento/idioma antes da primeira pintura.
- [ ] Testar claro/escuro e preferências.

Aceite: nenhuma classe existente quebra, sem flash de tema e componentes consumindo tokens.

## Fase 2 — AppShell e navegação

Arquivos prováveis: src/app/(app)/layout.tsx, src/components/NavegacaoApp.tsx, AppShell, Sidebar, MobileNavigation e Topbar.

- [ ] Desktop com sidebar persistente, grupos claros e perfil/suporte somente com dados reais.
- [ ] Mobile compacto, legível e sem overflow horizontal.
- [ ] Topbar para breadcrumb e controles globais.
- [ ] Reaproveitar indicador mobile do PR #14.
- [x] Adicionar resolver de rota mais específica nesta branch.
- [x] Fazer /visitas/nova vencer /visitas e deixar somente um aria-current.
- [ ] Testar rota exata, filha, barra final, prefixo inválido e navegação direta.

Aceite: um único item ativo em qualquer rota, foco de teclado visível e touch targets de 44px.

## Fase 3 — Componentes globais

- [ ] Consolidar botões primary, soft, ghost e danger.
- [x] Adicionar borda metálica animada, discreta e sem arco-íris.
- [ ] Validar o efeito em browser real, variantes, foco, disabled e movimento reduzido.
- [ ] Consolidar IconButton, cards, métricas, badges e tabelas.
- [ ] Criar FilterBar, FormField, Stepper, Tabs, Modal, Popover e Toast acessíveis.
- [ ] Criar EmptyState, ErrorState e componentes de loading.
- [ ] Remover duplicação somente após testes.

Aceite: componentes compartilhados, com variantes e estados completos, sem mudar regras de negócio.

## Fase 4 — Área técnica

Páginas confirmadas no main:
- [x] Início técnico (/) — desktop/mobile existentes no canvas.
- [x] Histórico (/visitas) — desktop/mobile.
- [x] Nova visita (/visitas/nova) — desktop/mobile.
- [x] Configurações (/configuracoes) — desktop/mobile.
- [x] Conta (/conta) — desktop/mobile.
- [x] Planos (/planos) — desktop/mobile.
- [x] Entrega pública (/o/[token]) — desktop/mobile (revisão do screenshot mobile pendente).

- [ ] Comparar Home com PR #31 e Doop.
- [ ] Preservar métricas locais e distinguir zero de erro de leitura.
- [ ] Preservar campos, validações e etapas reais da visita.
- [ ] Preservar fotos, assinatura, rascunho, offline queue e sync.
- [ ] Preservar pesquisa, filtros, status e identificação no histórico.
- [ ] Não inventar detalhes ou ações que não existam.

Aceite: todos os fluxos funcionais continuam íntegros e dados de demonstração não aparecem como reais.

## Fase 5 — Área administrativa

- [ ] Integrar console do PR #30.
- [ ] Visão geral, tráfego/IPs, eventos, APIs, usuários, integridade e auditoria conforme escopo existente.
- [ ] Confirmar autorização administrativa server-side própria.
- [ ] Manter fixtures sintéticas rotuladas como demonstrativas.
- [ ] Não ativar bloqueio, scanner, refresh ou telemetria sem backend real, autorização e testes.
- [ ] Confirmar tabelas, filtros, detalhes e breakpoints.

Aceite: nada sugere coleta ou integração não implementada.

## Fase 6 — Área pública, conta e documentos legais

- [x] Login, registro autorizado, verificação, recuperação e redefinição — desktop/mobile.
- [x] Página offline e acesso em desenvolvimento — desktop; [ ] versões mobile pendentes.
- [x] Privacidade, termos e cookies com frames desktop/mobile já existentes; revisar sua correspondência atual.
- [ ] Reutilizar DOCUMENTOS de src/lib/legal/conteudo.ts.
- [ ] Preservar controlador, canal, vigência, finalidades e bases legais reais.
- [ ] Preservar cinco idiomas onde já suportados.
- [ ] Não copiar o placeholder do protótipo por cima do conteúdo jurídico real.

Aceite: navegação legal disponível durante a leitura e nenhum texto jurídico alterado por inferência.

## Fase 7 — Skeletons específicos

Criar skeleton por estrutura de página:
- [ ] Home: hero, CTA, métricas e fila local.
- [ ] Histórico: busca, filtros e linhas de tabela.
- [ ] Nova visita: stepper, campos e áreas de evidência.
- [ ] Detalhe: cabeçalho, metadados, conteúdo e evidências.
- [ ] Conta: perfil e formulários.
- [ ] Configurações: grupos de preferência.
- [ ] Planos: cartões e condições existentes.
- [ ] Admin: métricas, gráficos, tabela e atividade.
- [ ] Documentos: tabs e blocos de texto.
- [ ] Login/recuperação: card e campos.
- [ ] Entrega pública: estrutura do documento.

Estados:
- [ ] Loading com aria-busy e role=status.
- [ ] Empty contextualizado.
- [ ] Error com retry quando possível.
- [ ] Success somente após confirmação real.
- [ ] Offline/sync pendente separado de erro permanente.
- [ ] Sem permissão sem revelar dados protegidos.

Aceite: skeleton preserva geometria, shimmer é reduzido em movimento reduzido e erro nunca vira zero silencioso.

## Fase 8 — Movimento e acabamento

- [ ] Gradientes ambientes reais com transform/opacity e baixa intensidade.
- [ ] FX desligado remove efeitos decorativos, sem remover foco ou feedback.
- [ ] prefers-reduced-motion e data-motion="reduzido" respeitados.
- [ ] Microinterações em botões, cards, tabs, popovers e modais.
- [ ] Transição de rota só se compatível com a navegação existente.
- [ ] Evitar blur pesado, vídeo de fundo, flashes e animação de layout.

Aceite: movimento discreto, sem layout shift e sem regressão de acessibilidade.

## Fase 9 — QA

Viewports: 320, 360, 390, 768, 1024, 1280 e 1440.
Temas: dark e light.
Movimento: normal e reduzido.
Idiomas: pt-BR, en, es, fr e de.
Fluxos: navegação direta, voltar/avançar, formulários, erro, empty, success, offline e sem permissão.
Acessibilidade: teclado, leitor de tela, axe e contraste.
Tabelas: identificação e status preservados no mobile.

Comandos obrigatórios: pnpm test e pnpm build. Executar npx tsc --noEmit e registrar separadamente eventuais erros preexistentes. Não declarar sessão autenticada testada sem banco/configuração disponíveis.

## Estado desta branch

Feito:
- [x] Branch design/doop-continuity criada de main.
- [x] Teste inicial de borda em tests/button-effects.test.ts.
- [x] src/app/button-effects.css criado com conic-gradient, ângulo registrável, variantes, hover, foco, disabled e movimento reduzido.
- [x] CSS carregado em src/app/layout.tsx após src/app/globals.css.
- [x] Teste de rota ativa em tests/rota-ativa.test.ts.
- [x] Helper src/lib/navegacao/rota-ativa.ts criado.
- [x] NavegacaoApp usa a rota mais específica.

Não verificado:
- [ ] CI do head final 69a0197; os heads intermediários ef36c5d, 4dcbc5d, 94b8eff e cc3a43f passaram em CI.
- [ ] pnpm test executado localmente nesta sessão.
- [ ] pnpm build executado localmente nesta sessão.
- [ ] Render visual do botão em navegadores reais.
- [ ] Matriz de suporte @property/conic-gradient.
- [ ] Integração dos PRs anteriores.

Ainda não feito:
- [ ] Tokens globais Doop.
- [ ] Tipografia Manrope local.
- [ ] AppShell e sidebar desktop.
- [ ] Navegação mobile final.
- [x] A maioria das rotas do main tem frames desktop/mobile; [ ] cobertura mobile offline/desenvolvimento e revisão final do PDF mobile.
- [ ] Skeleton por página.
- [ ] Revisão de animações, acessibilidade e screenshots.

## Próxima ação

1. Verificar Actions e status do head desta branch.
2. Corrigir falhas de testes/build antes de avançar.
3. Validar o efeito de borda e a regra de navegação.
4. Manter o PR #32 Draft e atualizar sua descrição/checklist conforme as etapas avancem.
5. Reconciliar #14/#16/#30/#31 e só então avançar com tokens e AppShell.
6. Atualizar este plano em cada retomada com evidência, arquivos, checks e próximo passo.

## Retomada por comando

Quando o usuário disser "continua o trabalho do PR #32":
- abrir PR #32, este plano e a especificação;
- verificar status atual da branch e arquivos locais modificados;
- preservar toda alteração do usuário;
- rever PRs dependentes;
- retomar a primeira tarefa desmarcada sem pedir o contexto já documentado;
- rodar testes e build antes de declarar conclusão;
- não fazer merge ou deploy sem autorização humana.


## Atualização de escopo — o Doop representa o site completo

O usuário esclareceu que o Doop precisa ser o **formato completo do site atual**, não apenas uma referência estética. A implementação integral no código só começa depois que o canvas cobre todas as rotas e breakpoints e o usuário aprova os frames.

### Canvas
https://doop.design/c/K1Vp6nQmX4

Páginas adicionadas:
- produto-tecnico-2026
- produto-publico-2026
- produto-mobile-2026

### Frames criados
Desktop:
- 07 Histórico — sNAr7LwUJ4
- 08 Nova visita — g0vwn2DIXR
- 09 Configurações — snbGggdZt1
- 10 Minha conta — zc4vmScX5o
- 11 Planos — FctcAyf2DM
- 12 Entrega por link — 3mdgNoPvDY
- 13 Login — PuloQnRoAF
- 14 Registro autorizado — RoEosxBFm6
- 15 Esqueci senha — N0J5igTXE1
- 16 Redefinir senha — cdMTbbOFKA
- 17 Verificar e-mail — ZReP4_VXhD
- 18 Sem conexão — lSVG47eGQ6
- 19 Aplicativo em desenvolvimento — n0kxugCQN-

Mobile:
- 20 Histórico — zviRSx_Xmx
- 21 Nova visita — HWIut9pkgu
- 22 Configurações — SydhfOISG2
- 23 Minha conta — VqhRMJiV9E
- 24 Planos — dV3RM3cnVM
- 25 Login — l96K5DGSc8
- 26 Registro autorizado — oiE7E31PQr
- 27 Esqueci senha — o2dSUjS9uQ
- 28 Redefinir senha — niXjZ9qrVf
- 29 Verificar e-mail — 2-OF9qaqHw
- 30 Entrega por link — VUXNYb8NI9 (screenshot falhou na ferramenta e precisa de nova revisão)

Pendências:
- [x] Criar /offline mobile — frame g7qhE5zlVN.
- [x] Criar /em-desenvolvimento mobile — frame TjYVPnouz4.
- [ ] Repetir screenshot de VUXNYb8NI9.
- [ ] Rever frames mobile originais Home/Admin/Legal.
- [ ] Aprovação humana explícita antes do redesign integral em código.

### Observações de comportamento
- /registro é autorizado, não signup livre.
- /esqueci-senha mantém resposta genérica.
- /conta não edita e-mail.
- /configuracoes não edita preços ou avisos legais.
- /planos tem valores de referência, sem cobrança nesta versão.
- /visitas/nova continua como formulário único, não wizard.
- /o/[token] usa link de acesso opaco e PDF.

### Estado do trabalho
Os frames recentes estão todos Draft. O Doop começou a falhar internamente nas últimas chamadas; não marcar os dois frames mobile de contingência como criados até o canvas voltar a responder.


## Atualização mobile final desta continuação

- [x] /offline mobile criado — g7qhE5zlVN.
- [x] /em-desenvolvimento mobile criado — TjYVPnouz4.
- [x] Login, registro autorizado, recuperação, redefinição e verificação em mobile.
- [x] Entrega por link mobile criada — VUXNYb8NI9.
- [x] Screenshots de VUXNYb8NI9, g7qhE5zlVN e TjYVPnouz4 capturados e revisados. O botão Baixar PDF de VUXNYb8NI9 foi ajustado para 44px.
- [ ] Rever os frames mobile originais Home/Admin/Legal.
- [ ] Obter revisão e aprovação humana do canvas completo.

O canvas totaliza 32 frames no momento desta atualização. Todos continuam Draft. A implementação integral do site no código ainda não começou; permanecem apenas as mudanças isoladas registradas anteriormente (borda de botões e resolver da rota ativa).


## Atualização final do QA mobile — 2026-12-02

- [x] Frame mobile /offline g7qhE5zlVN criado e screenshot revisado.
- [x] Frame mobile /em-desenvolvimento TjYVPnouz4 criado e screenshot revisado.
- [x] Frame mobile /o/[token] VUXNYb8NI9 capturado e revisado.
- [x] Botão “Baixar PDF” do frame mobile de entrega corrigido para 44px de altura.
- [ ] Revisar os frames originais mobile Home, Admin e documentos legais.
- [ ] Conferir o Admin desktop e a fronteira entre o protótipo e a rota ainda não integrada do PR #30.
- [ ] Fazer revisão transversal de navegação, consistência visual e estados globais.
- [ ] Apresentar o canvas integral ao usuário e aguardar aprovação humana.

Estado do canvas: 32 frames, todos Draft. Todas as rotas atuais do main têm uma proposta desktop e uma proposta mobile, reaproveitando os frames originais de Home e documentos legais. O console Admin continua separado em PR #30 e não está no main.

**Gate de implementação:** não iniciar a reconstrução integral de todas as páginas no código até a revisão e aprovação explícita do canvas pelo usuário.


## Atualização da conferência transversal — 2026-12-02

- [x] Frames originais Home desktop/mobile revisados.
- [x] Frames Admin desktop/mobile revisados; ficam explícitos os dados fictícios e a ausência de telemetria/ações reais.
- [x] Frames legais desktop/mobile revisados; placeholders foram substituídos por DOCUMENTOS reais de src/lib/legal/conteudo.ts e o shell público deixou de usar a sidebar autenticada.
- [x] Home desktop atualizada para remover “Meu desempenho”, que não é rota do main.
- [x] Atualizar o markup de navegação nos frames técnicos desktop/mobile para os cinco destinos reais; a marca representa a raiz (/).
- [x] Remover “Visão geral” duplicada dos frames internos e “Meu desempenho” inexistente da Home.
- [x] Adicionar Planos à navegação mobile e remover “Início” como item separado quando a marca já representa a Home.
- [ ] Recapturar screenshots pós-edição da navegação, pois o renderer falhou após as alterações de markup.
- [ ] Fazer auditoria final de consistência após a harmonização e só então apresentar o canvas para aprovação humana.

Observação: a cobertura de rotas e os frames estão criados, mas a navegação compartilhada não é considerada concluída. Todos os frames permanecem Draft. Não iniciar a implementação integral no código até resolver a navegação, concluir QA do canvas e obter aprovação do usuário.


## Atualização da navegação compartilhada — markup salvo

- [x] Home desktop e mobile: cinco destinos internos, sem “Meu desempenho” fictício.
- [x] Histórico, Nova visita, Configurações, Conta e Planos desktop: cinco destinos reais, sem “Visão geral” duplicada.
- [x] Cinco frames técnicos mobile: Nova visita, Histórico, Configurações, Conta e Planos; logo aponta para a Home.
- [x] Estados ativos atualizados por página.
- [ ] Screenshot pós-edição: o renderer Doop falhou após as alterações. Recapturar Home desktop/mobile e uma tela interna desktop/mobile antes do gate final.

Os menus estão salvos; o bloqueio remanescente é QA visual final desses menus, não a ausência de markup.


## Atualização final de shell e navegação — 2026-12-02

- [x] Unificar a ordem dos cinco destinos de NavegacaoApp nos frames técnicos desktop.
- [x] Unificar os cinco destinos nos frames técnicos mobile.
- [x] Home desktop sem item “Visão geral” duplicado e sem “Meu desempenho” inexistente.
- [x] Home mobile com marca como raiz, um único cabeçalho, uma única barra de navegação e três controles globais.
- [x] Remover notificação demonstrativa da Home (não há rota/ação de notificação no main).
- [x] Aumentar o alvo de toque da navegação mobile para 44px.
- [x] Capturas pós-edição solicitadas para Home mobile, Home desktop, Histórico desktop, Nova visita mobile e Planos mobile.
- [ ] Fazer um último passe transversal em todos os frames para confirmar FX/theme/language e estado ativo; algumas páginas públicas ainda podem precisar do mesmo terceiro controle FX.
- [ ] Apresentar o canvas inteiro ao usuário, obter aprovação e somente então iniciar a reconstrução completa em Next.js.

Todos os 32 frames continuam Draft. Nenhum merge ou deploy foi realizado.


## Atualização — PRs de importação literal do Doop

Autorização do usuário recebida em 2026-12-02: iniciar a implementação progressiva das telas do Doop, em PRs pequenos, e conectar cada tela aos dados reais. A aprovação cobre o início da migração visual; não autoriza merge ou deploy de produção.

### PR #33 — AppShell do Doop
- Branch: `design/doop-app-shell`
- Base: `design/doop-continuity` (PR #32)
- Link: https://github.com/slydtaz/laudo-rapido/pull/33
- Inclui tokens grafite/ultravioleta, sidebar desktop, navegação mobile, topbar, breadcrumb, controles de tema/movimento/idioma e dados do perfil via `GET /api/v1/conta`.
- Quatro arquivos alterados: CSS global, layout raiz, layout autenticado e NavegacaoApp.
- Estado: Draft; head `a3d68e2` validado com testes e build verdes no GitHub Actions, Vercel Preview verde. Sem merge.

### PR #34 — Home técnica + Histórico
- Branch: `design/doop-home-history`
- Base: `design/doop-app-shell`
- Home: perfil real para identidade do técnico; status de rede real; pendências e entregas do IndexedDB apenas do tenant da sessão; skeleton/carregamento, zero verdadeiro e falha de leitura explicitamente separados.
- Histórico: `useVisitas` e `GET /api/v1/visitas`, filtros e busca existentes, estado loading/error/empty/success, links reais para entrega/PDF e cópia do token.
- Proibido copiar 128/96, clientes/datas/status dos frames como dados de produção. O protótipo serve para visual e disposição apenas.
- Adicionar testes de estados reais e acessibilidade da nova tabela.
- Estado: Draft; head `81de659` passou 53 arquivos/276 testes e build; Vercel Preview READY. Revisão visual manual de breakpoints permanece pendente.

### PR #35 — Nova visita
- Branch: `design/doop-new-visit`
- Base: `design/doop-home-history`
- Importar o visual desktop/mobile, mantendo formulário único, IndexedDB, redução de fotos, assinatura, limites, validações, fila e sincronização. O fluxo não vira wizard.

### PR #36 — Conta, Configurações e Planos
- Branch: `design/doop-account-settings-plans`
- Base: `design/doop-new-visit`
- Conta permanece baseada em `GET/PATCH /api/v1/conta`. Preferências existentes de tema/idioma/movimento/texto e configuração central continuam sendo fonte de verdade. Planos permanecem catálogo informativo, sem cobrança real nesta versão.

### PR #37 — Autenticação pública
- Branch: `design/doop-public-auth`
- Base: `design/doop-account-settings-plans`
- Importar login, registro autorizado, esqueci/redefinir senha e verificar e-mail. Preservar allowlist, respostas anti-enumeração, cookies e handlers atuais. Não abrir signup público.

### PR #38 — Entrega pública, jurídico e estados
- Branch: `design/doop-public-delivery-legal`
- Base: `design/doop-public-auth`
- Importar entrega por token, /offline, /em-desenvolvimento e políticas. Conteúdo das páginas legais deve vir de `src/lib/legal/conteudo.ts`, não de texto ilustrativo do Doop.

### Critério por PR
- Mostrar visual Doop responsivo em screenshots reais.
- Conectar todos os dados exibidos a fontes reais existentes; placeholders só são permitidos em skeleton/empty e precisam ser semanticamente claros.
- Manter fluxos de negócio e permissões atuais.
- Testes e build devem passar no head do PR. Não reportar um check de outro SHA como se validasse o head novo.
- Draft até revisão; sem merge/produção automático.



### Acompanhamento de PRs — 2026-12-02 (segunda atualização)

- [x] PR #33 foi atualizado/rebaseado sobre a correção do teste de middleware no PR #32.
- [x] Novo head do PR #33: `a3d68e20e87b7b2d0488bf08db3bb15161f38923`.
- [x] CI do PR #33 passou em testes e build; Vercel Preview também marcou sucesso. O PR permanece Draft e sem merge.
- [x] PR #34 foi criado: https://github.com/slydtaz/laudo-rapido/pull/34.
- [x] A Home/Histórico têm implementação React nativa com dados reais; nenhuma fixture de demonstração do Doop foi copiada.
- [ ] CI de #34: duas execuções aparecem em andamento/queued na última verificação. Não marcar como verde até testar o head `e7ea732df8b23344fa2efd0c52252b09860c0d81`.
- [ ] Screenshot/QA manual do preview de #33 e #34; CI passa não substitui inspeção visual responsiva.
- [ ] Atualizar esta tabela e este plano quando o CI de #34 concluir e ao abrir a fatia de Nova visita (#35).


### Acompanhamento de PRs — 2026-12-02 (terceira atualização)

- [x] PR #33: AppShell importado, 4 arquivos, head `a3d68e2`; CI e Vercel Preview verdes.
- [x] PR #34: Home + Histórico importados com dados reais; head `81de659`; 53 arquivos de teste e 276 testes aprovados, build aprovado, Preview READY.
- [x] PR #35: Nova visita importada em React; formulário único preservado, imagens reduzidas, assinatura e IndexedDB/fila/sync existentes mantidos.
- [ ] PR #35: head `52b4867` removeu escapes duplicados do dicionário que quebraram a primeira compilação. CI e Preview do novo head ainda pendentes.
- [ ] Revisão visual manual de #33/#34/#35 nos breakpoints 320, 390, 768 e 1280px.
- PRs #33, #34 e #35 permanecem Draft, abertos e empilhados. Nada foi integrado à `main` ou publicado em produção.

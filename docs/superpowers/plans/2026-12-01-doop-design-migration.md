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
- [ ] Início técnico (/).
- [ ] Histórico (/visitas).
- [ ] Nova visita (/visitas/nova).
- [ ] Configurações (/configuracoes).
- [ ] Conta (/conta).
- [ ] Planos (/planos).
- [ ] Entrega pública (/o/[token]), após confirmar o comportamento de exposição.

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

- [ ] Login, registro, verificação, recuperação e redefinição.
- [ ] Página offline e tela de acesso em desenvolvimento.
- [ ] Privacidade, termos e cookies com tabs persistentes.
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
- [x] CSS importado em src/app/globals.css.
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
- [ ] Restante das páginas.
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

# PR #40 — Plano completo de design e navegação: organizações e colaboração

> **Natureza deste documento:** especificação de UX/UI, arquitetura da informação, navegação, estados visuais e QA. Não é um plano de implementação de backend. A próxima execução deve primeiro auditar o trabalho local ainda não enviado ao GitHub e só então completar o que realmente estiver faltando.

- Data da pesquisa e planejamento: 3 de dezembro de 2026.
- Branch de referência publicada: `integration/doop-semi-main`.
- PR: #40, permanece Draft.
- Documentos relacionados:
  - `docs/PR40-ROADMAP-PRODUTO.md`
  - `docs/PR40-ORGANIZACOES-EQUIPES-CONVITES.md`
  - `docs/PR40-DESIGN-ORGANIZACOES-COLABORACAO.md` (este documento)

---

## 0. Regra de execução: preservar e reconciliar o trabalho local antes de desenhar ou reconstruir

O agente responsável estava implementando esta atualização em fatias no ambiente local e interrompeu o trabalho antes de enviar tudo ao GitHub por limite semanal. Portanto, o conteúdo publicado na branch remota **não é uma representação garantida do estado atual do projeto local**.

Esta regra é obrigatória antes de qualquer nova edição:

1. Inspecionar `git status`, branch atual, upstream, commits locais não enviados, alterações staged/unstaged e arquivos untracked.
2. Inspecionar os diffs completos e os arquivos novos. Não executar reset, checkout destrutivo, clean, stash automático ou rebase que descarte trabalho local.
3. Fazer inventário das rotas, componentes, componentes compartilhados, tokens CSS, testes, protótipos e referências Doop que já foram criados localmente.
4. Comparar esse inventário com as telas e os fluxos definidos aqui.
5. Classificar cada item como:
   - **Concluído localmente:** existe, funciona visualmente e atende aos critérios; preservar.
   - **Parcial:** já existe, mas faltam estados, responsividade, navegação ou consistência; completar sem substituir.
   - **Existente, mas quebrado:** corrigir a implementação existente.
   - **Ausente:** desenhar e implementar a menor fatia que complete o fluxo.
   - **Bloqueado por backend:** desenhar o estado de interface, mas não simular sucesso nem inventar dados.
6. Criar um relatório de reconciliação com rota/componente, estado local, evidência, gaps e decisão. Só depois dividir o restante em fatias.

**Não reconstruir uma tela só porque ela não aparece no GitHub. Não descartar uma implementação local por ser diferente da proposta sem comparar qualidade, consistência, acessibilidade e comportamento.** Quando uma solução local já atender ou superar este plano, preservar e documentar a equivalência.

O objetivo é terminar o produto, não aumentar artificialmente a quantidade de commits ou reescrever o que já está bom.

## 1. Objetivo e limites do trabalho visual

A experiência deve comunicar três conceitos diferentes e permanentes:

- **Conta:** pessoa, identidade, preferências e segurança pessoal.
- **Organização:** espaço de trabalho, pessoas, papéis, convites, regras e atividade.
- **Trabalho:** laudos, modelos, pastas, revisão, anexos e compartilhamentos.

Toda tela precisa deixar claro o contexto atual. A pessoa não deve confundir seu perfil com a organização, nem confundir ser membro de uma organização com possuir acesso a todos os laudos.

### Incluído nesta fase

- Arquitetura da informação e navegação desktop/mobile.
- Seletor de organização e contexto ativo.
- Central de organizações e criação guiada.
- Visão geral da organização.
- Gestão visual de pessoas, convites, solicitações e perfis.
- Fluxo de adicionar/encontrar pessoas por handle, código, QR, link ou e-mail.
- Menus contextuais e ações visuais de membros.
- Central de notificações e atividade.
- Painel de trabalho, atribuições e revisão de laudos.
- Detalhe/leitor do laudo e histórico visual de versões.
- Consistência de listas, filtros, formulários, diálogos, estados e feedback.
- Responsividade, acessibilidade, movimento, idioma, temas e testes visuais.

### Fora do escopo desta fase

- Não implementar banco, migrações, autenticação, autorização, convites, descoberta pública, QR/token, e-mail, auditoria, sincronização ou endpoints.
- Não substituir APIs existentes nem inventar contratos de backend como se já estivessem prontos.
- Não ativar botões que aparentem convidar, aceitar, aprovar, compartilhar, excluir ou salvar quando a operação ainda não exista.
- Não reabrir o cadastro público apenas para acomodar o onboarding da organização.

A interface pode ser construída com dados reais já disponíveis e estados de demonstração explicitamente identificados. A ausência de API deve ser tratada como limitação de produto, não mascarada com sucesso fictício.

## 2. Diagnóstico visual da versão publicada que serve de baseline

A inspeção remota da branch encontrou os seguintes pontos. Eles são um baseline, não uma afirmação sobre o estado local não enviado:

| Área | Estado publicado observado | Direção visual |
|---|---|---|
| Navegação | `NavegacaoApp.tsx` lista oito destinos e reaproveita todos na navegação mobile | Reduzir a navegação primária mobile a quatro destinos frequentes + “Mais” |
| Contexto | Não foi encontrado seletor persistente de organização | Colocar o seletor no topo da sidebar e no cabeçalho mobile |
| Organização | `/organizacao` apresenta equipe e workspace na mesma página | Separar visão geral, pessoas, convites, papéis e configurações |
| Pessoas | `WorkspaceDesign.tsx` usa linhas com selects de papel, prioridade e status; convite está desabilitado | Criar lista pesquisável, perfil lateral e menus contextuais funcionais quando as ações existirem |
| Compartilhados | `LaudosExtras.tsx` usa exemplos locais e seleção de destinatários; envio está desabilitado | Padronizar inbox/enviados, filtros e detalhe de acesso; não simular envio |
| Laudos | `LaudosDesign.tsx` contém exemplos locais e navegação para modelos/compartilhamentos | Consolidar lista e detalhe com status, responsável, revisão e escopo de visibilidade |
| Notificações | `AlertasDemo.tsx` apresenta opções demonstrativas | Projetar uma central de notificações real; remover o DEMO da navegação final |
| Conta | `/conta` ainda apresenta nome e empresa no mesmo formulário | Perfil pessoal separado das configurações da organização |
| Pastas e escopo | Há escopos pessoal/equipe no domínio visual existente | Mostrar o escopo de maneira inequívoca nas listas e no detalhe |

Antes de editar, repetir essa inspeção no checkout local e atualizar a tabela com o estado verdadeiro encontrado.

## 3. Arquitetura da informação

### Navegação principal

**Desktop, sidebar persistente:**

1. Seletor da organização ativa.
2. Grupo **Trabalho**:
   - Início
   - Laudos
   - Modelos
   - Compartilhados
3. Grupo **Organização**:
   - Visão geral
   - Pessoas
   - Convites
   - Atividade
   - Configurações
4. Área inferior:
   - Ajuda/central de suporte, se disponível
   - Perfil pessoal e segurança

A visibilidade de itens administrativos deve acompanhar a capacidade real da conta, mas a navegação não substitui autorização. Não esconder toda a organização para um colaborador que pode consultar laudos; esconder apenas as ações administrativas que ele não pode executar.

**Mobile:**

- Cabeçalho compacto com marca, organização ativa e acesso a notificações/perfil.
- Navegação inferior com no máximo quatro destinos frequentes e uma entrada **Mais**. Sugestão inicial: Início, Laudos, Compartilhados e Mais.
- Ação **Criar laudo** pode ser um CTA contextual destacado na listagem e no início; não criar um quinto item fixo se isso apertar os alvos.
- **Mais** abre uma folha inferior ou drawer de tela cheia com Modelos, Pessoas, Convites, Atividade, Configurações, Conta e Segurança.
- Evitar replicar os oito destinos atuais em uma bottom bar estreita.
- Em tablet, adaptar entre rail/sidebar e drawer; não reduzir a sidebar desktop até que labels e alvos fiquem ilegíveis.

A navegação deve ser adaptativa por largura real do viewport, não por detecção de dispositivo.

### Rotas e agrupamento visual propostos

Manter as rotas existentes quando forem boas e compatíveis. As rotas abaixo são uma proposta de organização visual; não exigem que o backend seja alterado nesta fase.

| Área | Rota/tela | Papel na navegação |
|---|---|---|
| Trabalho | `/` | Início e fila pessoal |
| Trabalho | `/laudos` | Lista e filtros de laudos |
| Trabalho | `/laudos/novo` | Criação guiada |
| Trabalho | `/laudos/[id]` | Leitura e ações do documento |
| Trabalho | `/compartilhados` | Recebidos e enviados |
| Trabalho | `/modelos` | Biblioteca de modelos |
| Organização | `/organizacoes` | Central e seletor de organizações |
| Organização | `/organizacoes/nova` | Criação de organização |
| Organização | `/organizacao` | Visão geral da organização ativa |
| Organização | `/organizacao/pessoas` | Membros e perfis |
| Organização | `/organizacao/membros` | Alias/redirect de compatibilidade para `/organizacao/pessoas` |
| Organização | `/organizacao/convites` | Convites pendentes e histórico |
| Organização | `/organizacao/adicionar` | Encontrar e convidar pessoas |
| Organização | `/organizacao/atividade` | Atividade da organização |
| Organização | `/organizacao/configuracoes` | Preferências e políticas |
| Organização | `/organizacao/papeis` | Explicação visual de papéis |
| Conta | `/conta` | Perfil pessoal |
| Conta | `/conta/seguranca` | Segurança e dispositivos |

A tela `/conta/equipe` pode continuar como redirecionamento de compatibilidade, mas a equipe deve ser uma área da organização, não um submenu indistinto de Minha Conta.

## 4. Shell, seletor e sinalização do contexto atual

### Seletor de organização

Posicionamento:
- Desktop: primeiro bloco da sidebar, acima dos destinos de trabalho.
- Mobile: cabeçalho, sempre acessível.
- Em páginas críticas, manter o nome/avatar da organização também no título contextual ou breadcrumb.

Abertura do seletor:
- Avatar/monograma da organização, nome curto, chevron e indicador de contexto.
- Menu com organizações recentes/favoritas, papel da pessoa em cada uma e estado atual.
- Opção separada **Área pessoal** quando existir.
- Busca quando houver muitas organizações.
- Ações no final: **Criar organização** e **Gerenciar organizações**.
- O item ativo deve ter estado selecionado evidente; não depender apenas de cor.
- Não listar organizações de que a conta não participa.

Ao trocar:
- Preservar o destino equivalente quando fizer sentido (por exemplo, Laudos → Laudos na outra organização).
- Se o destino não existir no outro contexto, levar à visão geral da organização.
- Mostrar o nome do contexto novo no shell imediatamente após a mudança visual confirmada.
- Não reutilizar filtros, seleção de documentos, rascunhos ou resultados de busca de outra organização.
- Não apresentar telas antigas por trás durante a transição.
- Se houver alterações não salvas, avisar antes da troca e permitir voltar para concluir ou descartar explicitamente.

### Breadcrumb e cabeçalho

O cabeçalho deve mostrar hierarquia real, não apenas “Laudo Rápido / título”. Exemplo:

`Organização Aurora / Pessoas / Camila Souza`

- Título da página curto e inequívoco.
- Subtítulo explica o objetivo, não repete o título.
- Uma ação primária por tela; ações secundárias à direita ou em menus.
- Ações destrutivas afastadas do CTA primário.
- O cabeçalho não deve repetir nome do app, nome da organização e título em três lugares com a mesma hierarquia.

## 5. Central de organizações — visão de seleção

A página deve ajudar a pessoa a responder: “De quais organizações faço parte e para onde quero ir?”

Layout:
- Cabeçalho **Minhas organizações** com texto explicando que a conta pode participar de mais de um espaço.
- CTA primário **Criar organização**.
- Convites pendentes em uma seção distinta, sem parecer que já são organizações ativas.
- Cards/lista de organizações com avatar, nome, papel atual, estado e última área acessada quando esse dado existir.
- Organização ativa com indicação explícita **Atual**.
- Ações por item: abrir, definir como favorita, copiar nome/identificador quando apropriado, sair (somente quando permitido).
- Busca somente quando a quantidade justificar; não mostrar uma barra vazia de enfeite.

Estados:
- Nenhuma organização: explicar a diferença entre conta e organização; mostrar **Criar organização** e **Entrar com convite**.
- Um único espaço: não forçar visita à central sempre que a pessoa fizer login.
- Convites pendentes: card com organização, quem convidou, papel proposto e expiração.
- Erro: preservar o que estava selecionado e oferecer tentar novamente.
- Loading: skeleton com geometria próxima aos cards finais, sem spinner isolado para toda a página.

## 6. Criação de organização — fluxo e telas

O fluxo deve ser um wizard enxuto, progressivo e com resumo. Não usar um formulário gigante de uma só vez.

### Etapa 1 — Identidade

Campos:
- Nome da organização (obrigatório).
- Identificador amigável/slug sugerido, editável somente quando disponível.
- Descrição opcional.
- Tipo/categoria de atividade opcional.
- Imagem/logotipo opcional, com iniciais automáticas como fallback.

Design:
- Prévia do avatar e nome no próprio formulário.
- Explicar onde o nome aparece.
- Não exigir endereço, CNPJ ou informação empresarial no primeiro uso sem uma razão real do produto.
- Não misturar nome pessoal com nome da organização.

### Etapa 2 — Preset de equipe

Apresentar quatro cards comparáveis, sem transformar a escolha em contratação:

- **Pessoal:** espaço privado, simples, com possibilidade de convidar pessoas depois.
- **Pequena equipe:** colaboração básica, proprietário/admin/colaborador/leitor explicados em linguagem simples.
- **Operação:** maior foco em distribuição, revisão, acompanhamento e auditoria visual.
- **Personalizado:** ajustar as opções iniciais.

Cada card deve ter: para quem serve, o que muda inicialmente e link “Ver permissões”. Um estado selecionado claro e uma comparação compacta. Não usar métricas promocionais inventadas nem bloquear o usuário em um preset.

### Etapa 3 — Papéis e regras iniciais

Exibir um resumo visual de quem pode administrar a organização, convidar pessoas, criar laudos, editar, revisar e consultar. Não expor uma matriz técnica enorme neste passo.

- O criador é apresentado como Proprietário.
- Papéis e capacidades são explicados em linguagem humana.
- Oferecer configuração padrão segura.
- Mostrar que o preset pode ser alterado depois, respeitando o papel da pessoa.
- Distinguir **administrador da organização** de qualquer papel de administração da plataforma.

### Etapa 4 — Adicionar pessoas (opcional)

Mostrar opções compactas: procurar por @handle/código, QR/link, código de convite e e-mail. Deve ser totalmente pulável. Não bloquear criação por falta de convidados.

### Etapa 5 — Revisão

Resumo do nome, imagem, preset, papéis iniciais e convidados selecionados. CTA **Criar organização**. Não exibir contagem de membros ou sucesso antes de a operação real ser confirmada.

Após conclusão confirmada, abrir a visão geral da nova organização e oferecer próximos passos. Não enviar automaticamente convites para destinatários apenas selecionados localmente.

### Estados de formulário

- Erro inline junto ao campo, sem perder valores válidos.
- Slug indisponível com sugestões, não apenas “erro”.
- Voltar mantém o conteúdo.
- Duplo clique mostra estado de processamento e não duplica visualmente a operação.
- Em mobile, resumo final acessível sem esconder o botão atrás do teclado.
- Indicador de etapa com nomes curtos e progresso legível.

## 7. Visão geral da organização — dashboard útil, sem vaidade

A visão geral deve ser um painel de trabalho acionável, e não um conjunto de números decorativos.

Blocos recomendados:
1. **Fila da organização:** laudos em rascunho, aguardando revisão, com correções solicitadas e prontos para entrega.
2. **Meu trabalho:** tarefas e documentos atribuídos à pessoa atual.
3. **Atividade recente:** eventos relevantes, com autor, objeto e horário.
4. **Pessoas:** membros ativos e convites aguardando resposta; não listar todos os e-mails na Home.
5. **Prazos:** itens vencendo, somente se o produto realmente possuir prazo.
6. **Atalhos:** criar laudo, adicionar pessoa e abrir compartilhados.

Regras:
- Cada número/counter leva à lista filtrada correspondente.
- Se não há dado real disponível, omitir o indicador em vez de mostrar zero falso.
- Cards devem priorizar texto e ação; não usar gráficos sem série temporal e pergunta clara.
- Não transformar a Home em um feed infinito; exibir amostra recente e link para atividade completa.
- O conteúdo deve respeitar o papel do usuário, sem apresentar ações que não pode executar.

## 8. Pessoas — lista, perfil e gestão

### Lista de pessoas

Cabeçalho:
- Título **Pessoas**.
- Contagem de membros somente com dado real.
- CTA **Adicionar pessoas** para quem tiver permissão.
- Busca por nome, @handle e código público.
- Filtros compactos: papel, status e tipo de acesso.
- Abas ou filtros para **Ativos**, **Convites pendentes**, **Suspensos** e **Solicitações**. Evitar quatro páginas diferentes se a relação for pequena.

Desktop:
- Tabela com colunas: Pessoa, Papel, Status, Participação/atividade quando houver justificativa, Ações.
- Identidade deve mostrar avatar, nome e @handle/código. E-mail não é o identificador visual primário.
- Papel/status com rótulos textuais, não apenas bolinhas coloridas.
- Ações frequentes podem aparecer de forma explícita; ações raras ficam no menu de contexto.

Mobile:
- Cada pessoa vira card/linha vertical com avatar, nome, identificador, papel e status.
- Botão de menu sempre acessível por toque; não depender de hover.
- Evitar tabela com rolagem horizontal para apenas três ou quatro dados essenciais.
- Informações secundárias podem aparecer ao abrir o perfil.

### Perfil de membro

Drawer lateral em desktop ou página dedicada em mobile:
- Avatar, nome, handle/código público.
- Papel na organização atual e estado.
- Data de entrada, se existir.
- Documentos atribuídos à pessoa, somente para gestores autorizados.
- Resumo de atividades relevantes da organização.
- Ações administrativas permitidas em seção separada.
- Não revelar e-mail privado, outras organizações, dados de perfil sensíveis ou histórico de documentos fora do escopo de autorização.

### Menus de três pontos

Todo botão de overflow precisa abrir um menu real. Se o item não tem ação pronta, não apresentar uma opção que pareça ativa; se não houver ações, remover o botão.

Membro ativo:
- Ver perfil.
- Copiar @handle.
- Copiar código público.
- Copiar link de perfil (se a página pública mínima estiver disponível).
- Alterar papel.
- Alterar prioridade/atribuição, se a prioridade tiver significado real.
- Suspender acesso.
- Remover da organização.
- Transferir propriedade, em fluxo separado e apenas para o papel permitido.

Convite pendente:
- Ver detalhes.
- Copiar link/QR/código vigente.
- Reenviar quando houver canal de entrega.
- Gerar novo convite.
- Revogar.

Solicitação de entrada:
- Ver perfil mínimo.
- Aprovar, selecionando papel explícito.
- Recusar.
- Bloquear novas solicitações, se a política permitir.

Comportamento:
- Desktop: menu alinhado ao acionador, sem sair da viewport.
- Mobile: action sheet ou popover largo, com rótulos e área de toque confortável.
- Itens destrutivos agrupados no final, em estilo de perigo e com confirmação.
- Menos de 12 itens por menu; preferir 5–8.
- Fechar ao selecionar, clicar fora ou pressionar Escape.
- Devolver foco ao acionador depois de fechar.
- Teclado: Enter/Espaço para abrir, setas para mover, Home/End quando aplicável, Escape para fechar.
- Acionador com nome acessível, `aria-haspopup="menu"` e `aria-expanded` sincronizados.
- Não usar apenas ícones sem texto para ações desconhecidas.

**Importante:** mudar papel não deve estar escondido atrás de menu se for uma das tarefas frequentes do gestor. Pode ser um campo editável em linha com salvamento/feedback claro. O menu deve guardar ações ocasionais, não ser um depósito de tudo.

## 9. Adicionar pessoas — experiência unificada

A tela deve apresentar os métodos sem fazer o usuário decidir entre opções técnicas obscuras. Título sugerido: **Adicionar pessoas à organização**. Subtítulo: “Encontre alguém ou compartilhe um convite para entrar neste espaço.”

### Entrada da tela

- Campo principal com placeholder `@nome ou código da pessoa`.
- Abaixo, métodos alternativos em cartões/abas: QR, Link de convite, Código rápido e E-mail.
- Explicar diferença entre **encontrar um perfil** e **convidar para esta organização**.
- Permitir selecionar papel antes de gerar convite, mostrando resumo do que a pessoa poderá fazer.
- Não compartilhar o papel de Proprietário por padrão.

### Busca por @handle/código

Estados visuais:
- Vazio: exemplos de formato, botão de colar e link “Onde encontro meu código?”.
- Digitando: debounce visual e feedback de consulta; não mostrar uma lista global sem o texto exato.
- Encontrado: card mínimo com avatar, nome, handle e indicador de conta.
- Não encontrado: orientação para conferir o identificador ou usar link/e-mail.
- Muitos resultados: evitar lista ambígua; exigir correspondência exata ou um identificador adicional.
- Resultado selecionado: resumo do destinatário e papel proposto.
- Já é membro: informar claramente e não oferecer novo convite.
- Convite já pendente: direcionar para o convite existente, evitando duplicidade visual.

Não expor e-mail, organizações ou arquivos no resultado de busca.

### QR Code

Dois modos visualmente distintos:
1. **Meu QR de perfil:** identifica o perfil mínimo da pessoa. O QR pode levar a uma página de perfil, mas nunca adiciona à organização automaticamente.
2. **QR de convite da organização:** abre uma página de convite com organização, convidador e papel proposto.

Tela deve permitir ampliar, baixar/compartilhar quando a função existir e copiar o link. Mostrar organização e validade em texto, pois QR sem contexto é difícil de conferir. Disponibilizar fallback digitável.

No mobile, oferecer ação “Escanear QR” somente se a capacidade estiver implementada; manter alternativa de colar link/código. Permitir negar acesso à câmera sem bloquear a jornada.

### Código rápido

- Formato legível, com caracteres sem ambiguidade.
- Tela do gestor: código, nome da organização, papel proposto, validade e botão de copiar.
- Tela de entrada: campo com agrupamento automático e botão **Continuar**.
- Prévia da organização antes de pedir entrada/aceitar convite.
- Aviso de expiração e estados inválido/expirado/revogado.
- Evitar mostrar códigos permanentes ou confundir com MFA.
- Não apresentar contagem de usos como real se o serviço não fornecer.

### Link de convite

- Tela do gestor mostra destinatário/escopo, papel, validade, estado e ações.
- Prévia de convite mostra quem convidou, qual organização e qual papel está sendo oferecido.
- Não aceitar automaticamente ao abrir.
- Se não autenticado, preservar o destino e retornar à confirmação depois do login.
- Se a conta atual não corresponde ao destinatário de um convite nominal, explicar e permitir trocar de conta.
- O botão **Copiar link** deve dar feedback sem toast de “convite enviado”; copiar não é enviar.

### E-mail

- Manter como fallback familiar.
- Entrada múltipla com validação visual por destinatário.
- Exibir estado por pessoa (válido, duplicado, já membro, convite pendente) somente quando confirmado pela fonte real.
- Não revelar se um e-mail existe no sistema para qualquer pessoa sem autorização.
- Oferecer convite sem e-mail para usuários existentes via handle/código.

## 10. Convites — lista, detalhes e confirmação

Lista de convites:
- Abas ou filtros: pendentes, aceitos, expirados, revogados.
- Organização, destinatário (quando nominal), convidador, papel, data, validade e estado.
- Menu de ações: copiar, reenviar (quando aplicável), regenerar, revogar.
- Estados vencidos devem ser visíveis, mas não competir com convites pendentes.

Tela de aceitar convite:
- Nome e avatar da organização.
- Nome de quem convidou.
- Papel e resumo de permissões em linguagem clara.
- Conta atualmente autenticada que será adicionada.
- Botões separados **Aceitar convite** e **Recusar**.
- Aviso de privacidade: entrar na organização não significa obter acesso automático a todos os documentos privados.
- Sucesso só depois da confirmação real. Em falha, manter contexto e oferecer solicitar novo convite.

## 11. Colaboração no laudo — design de ponta a ponta

### Lista de laudos

Padronizar hierarquia e densidade:
- Título do documento.
- Cliente/unidade ou identificação secundária.
- Código e atualização.
- Responsável principal.
- Estado (rascunho, em revisão, correções solicitadas, aprovado, concluído, compartilhado), apenas quando o estado existir.
- Escopo (Pessoal ou Organização) em local consistente.
- Indicador de compartilhamento/pendências quando real.

Ferramentas:
- Busca por título/código.
- Filtros salvos: Meus rascunhos, Atribuídos a mim, Aguardando minha revisão, Correções solicitadas, Concluídos e Compartilhados comigo.
- Ordenação por atualização, prazo e título quando disponível.
- Alternância lista/card somente se ajudar; a lista é o padrão em grandes volumes.
- Seleção em lote apenas para ações que sejam seguras e implementadas.

### Leitor/detalhe do laudo

Desktop:
- Cabeçalho com título, código, status, escopo e última atualização.
- Coluna principal com seções do documento, anexos, comentários e linha do tempo.
- Painel lateral com responsável, revisor, permissões e metadados.
- Ações contextuais: editar, atribuir, solicitar revisão, aprovar, compartilhar e exportar, visíveis somente quando forem permitidas e implementadas.
- Em rolagem, manter acessível a ação principal sem criar duas barras fixas concorrentes.

Mobile:
- Uma coluna.
- Metadados em resumo expansível.
- Abas/segmentos para Documento, Atividade e Arquivos, se a rolagem ficar excessiva.
- Ação principal persistente apenas quando não cobrir o conteúdo nem o teclado.
- Painel lateral vira bloco ou drawer.
- Comentários e anexos não podem exigir hover.

### Revisão e aprovação

Fluxo visual:
1. Autor salva o documento como rascunho.
2. Atribui responsável/revisor quando essa função estiver disponível.
3. Revisor recebe item na própria fila.
4. Revisor comenta por seção ou no documento e escolhe aprovar ou pedir correções.
5. Autor recebe a pendência e envia uma nova revisão.
6. A versão aprovada fica identificada como versão revisada/aprovada; a anterior permanece no histórico.
7. Entrega/exportação deve mostrar claramente qual versão está sendo utilizada.

O design precisa explicar o estado e o próximo responsável em qualquer momento. Não utilizar somente cores. Exibir “Aguardando revisão de [pessoa]” ou “Correções solicitadas por [pessoa]” quando o dado existir.

### Comentários e menções

- Separar comentário geral de comentário ancorado a uma seção/campo.
- Mostrar autor, horário, contexto e estado (aberto/resolvido) quando houver.
- Menção `@pessoa` com sugestões e teclado; mostrar resultado mínimo.
- Permitir resolver/reabrir comentários quando o fluxo existir.
- Evitar usar comentários como substitutos de um histórico formal de aprovação.
- Não mostrar comentário interno no documento público/exportado sem decisão explícita do produto.

### Histórico de versões e conflitos

- Timeline de versões com autor, data e resumo da alteração.
- Comparação lado a lado em telas grandes; diff linear e navegável no mobile.
- Marcar campos adicionados, removidos e modificados sem depender só de vermelho/verde.
- Mostrar versão atual e versão base da comparação.
- Restaurar versão só quando o fluxo existir e com confirmação; nunca substituir silenciosamente a versão atual.
- Para conflito de edição, mostrar “Sua versão” e “Versão mais recente” com opção de comparar. Não escolher vencedora silenciosamente.

## 12. Pastas e visibilidade pessoal/equipe

Pastas e documentos precisam mostrar claramente o escopo. O texto **Pessoal** ou **Organização** deve ficar perto do nome ou breadcrumb, não escondido em tooltip.

- Ícone distinto pode complementar o rótulo, nunca substituí-lo.
- Filtros rápidos: Pessoal, Organização, Compartilhado comigo.
- Em uma organização, não mostrar pasta pessoal de outra pessoa como se pertencesse à equipe.
- Ao mover entre escopos, abrir confirmação explicando o impacto esperado e a visibilidade resultante. Não mover por arrastar/soltar sem feedback.
- Navegação de pastas deve ter breadcrumb, botão voltar, contagem útil e estado vazio contextual.
- Não usar “Compartilhado” como sinônimo de “pertence à organização”: são escopos diferentes.
- Nas listas, distinguir criador, responsável atual e quem compartilhou.

## 13. Notificações e atividade

### Central de notificações

- Ícone no cabeçalho com contador somente de não lidas.
- Painel rápido mostra poucas notificações recentes e link para **Ver todas**.
- Página completa com filtros: Todas, Não lidas, Menções, Laudos, Organização e Convites.
- Cada item: ícone/tipo, texto com sujeito e ação, objeto, data e organização de origem.
- Ação principal abre o contexto exato; por exemplo, um comentário abre o laudo e posiciona na conversa.
- Marcar como lida não deve esconder a notificação instantaneamente se isso quebrar a posição de leitura.
- Ações de preferências ficam em Configurações, não misturadas no menu de cada notificação.
- Não reutilizar `AlertasDemo` como experiência final. Remover exemplos de sucesso/erro demonstrativos da navegação de produção.

### Atividade da organização

Uma timeline separada de notificações:
- Foco em eventos da organização, não em alertas pessoais.
- Filtros por pessoa, tipo de evento, laudo e período.
- Texto estruturado: “Camila alterou o responsável do laudo X” e não “Atividade atualizada”.
- Detalhe mostra apenas informações que o leitor está autorizado a consultar.
- Distinguir evento de auditoria de mensagem de conversa; não colocar texto sensível completo na timeline.

## 14. Configurações da organização e papéis

Separar em subáreas com navegação local:

- Geral: nome, imagem e descrição.
- Pessoas e convites: atalhos para gestão.
- Papéis e permissões: matriz legível de capacidades.
- Privacidade e acesso: política de convite e visibilidade.
- Plano e uso: somente o que já estiver disponível de forma real.
- Atividade/auditoria: histórico e exportação, se aplicável.

### Matriz de permissões visual

Apresentar ações nas linhas e papéis nas colunas. Agrupar em:
- Organização e pessoas.
- Laudos e pastas.
- Revisão e aprovação.
- Compartilhamento e exportação.

Para cada permissão:
- Nome simples.
- Descrição do efeito.
- Estado de cada papel.
- Indicação se é herança do preset ou configuração personalizada.

Não usar toggles que parecem editáveis quando a capacidade ainda não está implementada. Exibir configurações de leitura como leitura; configurações futuras devem ser omitidas ou claramente rotuladas como indisponíveis.

## 15. Design system e linguagem visual

### Manter continuidade

A branch já possui tokens claros/escuros, tipografia Sora/DM Sans, violeta como cor principal e ciano como acento. A nova área deve ampliar o sistema atual, não introduzir uma segunda marca.

- Violeta: ações primárias, seleção e foco.
- Ciano: informação e acentos secundários.
- Verde: sucesso confirmado.
- Coral/vermelho: erro, risco e destruição.
- Neutros: estrutura, leitura, separadores e superfícies.
- O status deve sempre conter texto; cor é redundante.

### Hierarquia e densidade

- Um título principal por página.
- Subtítulo explicativo de uma linha quando necessário.
- Cards reservados a grupos de conteúdo distintos; evitar card dentro de card.
- Não colocar cada campo e cada frase em um contêiner próprio.
- Usar listas/tabelas para dados repetitivos; cards para escolhas, resumos e objetos com contexto.
- Alinhar nome, metadados, status e ações de forma consistente.
- Usar largura máxima de leitura para conteúdo longo e ampliar a largura útil para tabelas e dashboards.
- Rótulos e metadados devem ser legíveis em mobile; não usar texto auxiliar minúsculo para carregar informação importante.
- Evitar excesso de bordas, sombras e gradientes simultâneos. Superfícies devem ser convencionais e previsíveis; o sistema visual já tem movimento no fundo.
- Uma ação primária por região, sem três botões com o mesmo peso.

### Botões

- Primary preenchido para ação principal.
- Secondary/outline ou soft para ação paralela.
- Ghost para ações leves e navegação contextual.
- Danger só para ação destrutiva.
- Não aplicar o mesmo efeito brilhante a todos os botões; movimento decorativo deve permanecer excepcional e não competir com rótulos.
- Botões com ícone devem manter rótulo quando o significado não for universal.
- Loading deve preservar largura e texto/contexto; desabilitar duplo submit.
- Estados hover, active, disabled, focus e pressed devem ser consistentes em desktop e toque.

### Ícones e status

- Usar conjunto consistente já presente no projeto.
- Não misturar emojis, outline e filled de estilos diferentes.
- Avatar usa imagem quando disponível; iniciais como fallback.
- Estado ativo/inativo sempre por texto + marcador.
- Papel deve ser um rótulo entendível; evitar abreviações internas.

## 16. Responsividade

Validar, no mínimo, os viewports: 320, 360, 390, 430, 768, 1024, 1280 e 1440px.

### Compacto (até ~719px)

- Navegação inferior de quatro destinos + Mais.
- Cabeçalho compacto; seletor de organização continua visível.
- Tabelas se transformam em listas de cards, não simplesmente encolhem.
- Diálogos se tornam bottom sheets ou páginas dedicadas conforme o formulário.
- Menus de ações cabem na viewport.
- Formulários em uma coluna; ações principais acessíveis com teclado e sem ficarem escondidas atrás do teclado virtual.
- Drawer não deve ocupar toda a tela sem necessidade; preservar botão de fechar e contexto.

### Médio (~720–1023px)

- Sidebar recolhida ou drawer persistente conforme espaço.
- Conteúdo com duas colunas só quando ambas continuarem legíveis.
- Painéis laterais podem virar drawer.
- Navegação não deve ficar espremida entre marca e controles.

### Expandido (1024px em diante)

- Sidebar persistente, com opção de recolher.
- Tabelas completas quando isso melhorar a comparação.
- Detalhe de laudo em duas colunas.
- Painel contextual sem reduzir o conteúdo principal a uma coluna estreita.
- Breadcrumb e ações ficam em linha, com quebra controlada.

Breakpoints não devem gerar mudanças bruscas de geometria em larguras intermediárias. Testar também zoom de 200%, texto maior e orientação landscape.

## 17. Acessibilidade e comportamento de interação

Usar WCAG 2.2 AA como referência mínima de aceitação e os padrões WAI-ARIA APG para widgets complexos.

- Contraste de texto normal de pelo menos 4.5:1; texto grande e componentes/ícones com os requisitos correspondentes.
- Alvo de toque preferencial de 44–48 CSS px nos controles principais, mesmo quando o mínimo normativo aplicável for menor.
- Foco visível em links, menus, tabs, diálogos, botões e campos.
- Não comunicar seleção, status ou erro apenas por cor.
- Toda ação por mouse deve ter alternativa de teclado.
- Menu: foco entra no primeiro item, setas navegam, Escape fecha e devolve foco.
- Tabs: setas movem entre tabs; Enter/Espaço ativam quando o padrão for manual; painel associado tem relação acessível.
- Combobox de busca: setas percorrem sugestões, Enter confirma, Escape fecha e foco retorna ao campo.
- Dialog: título/descrição acessíveis, foco inicial coerente, foco contido quando modal e retorno ao acionador ao fechar.
- Não usar `div` clicável como substituto de botão/link.
- Não remover outline sem substituto.
- Respeitar movimento reduzido e evitar animações essenciais para compreender o estado.
- Foco não deve ficar coberto por topbar, sidebar, bottom nav ou drawer fixo.
- Erros devem ser associados aos campos e anunciados sem depender de toast temporário.
- Todo ícone que seja controle tem nome acessível.
- Validar com teclado, leitor de tela e navegação por toque.

## 18. Movimento e feedback visual

A linguagem visual pode manter o fundo e microinterações já adotados na PR, mas as telas de trabalho pedem foco e leitura.

- Transições de página: discretas, entre 120–220 ms quando fizerem sentido.
- Menus e popovers: entrada curta, sem deslocamentos longos ou blur pesado.
- Tabs: indicador deslizante pode permanecer, mas não deve atrasar troca de conteúdo.
- Loading: skeleton para estruturas previsíveis; spinner apenas para ação pontual.
- Salvamento real: feedback depois da confirmação, sem mensagem otimista de sucesso enganosa.
- Erro: mensagem próxima da ação/campo e opção clara de recuperação.
- Movimento reduzido: desativar deslocamentos e loops decorativos, preservar mudanças de estado instantâneas.
- Evitar contadores que pulam, blobs atrás de texto e efeitos de brilho que prejudiquem contraste.

## 19. Estados de interface obrigatórios

Toda tela nova ou revisada deve ser avaliada nos estados abaixo:

| Estado | Comportamento esperado |
|---|---|
| Inicial/vazio | Explicar o que existe ali e oferecer a próxima ação adequada |
| Loading | Skeleton de forma e densidade semelhantes ao conteúdo |
| Atualização | Preservar conteúdo anterior quando seguro e mostrar atualização discreta |
| Sucesso | Confirmar apenas operação real e mostrar próximo passo |
| Erro | Explicar sem culpar o usuário; preservar dados do formulário |
| Sem permissão | Explicar acesso restrito sem vazar dados |
| Não encontrado | Mensagem neutra e ação para voltar/pesquisar |
| Offline | Informar conexão e distinguir rascunho local de conteúdo sincronizado |
| Conflito | Mostrar versões e permitir comparar antes de resolver |
| Desabilitado | Explicar o requisito ausente; não parecer botão quebrado |
| Expirado/revogado | Explicar o estado e como pedir novo convite/acesso |

Exemplos fictícios devem ser claramente identificados em previews. Não usar dados demonstrativos dentro de listas que pareçam resultados reais de usuário.

## 20. Pesquisa, filtros e comandos

- Busca contextual em Pessoas, Laudos, Modelos e Atividade.
- Busca global futura só deve aparecer quando conseguir respeitar o escopo de acesso; não mostrar “tudo” se não há índice/permite verificação.
- Filtros ativos devem aparecer como chips removíveis ou controles visíveis.
- Oferecer limpar filtros e resultado vazio com explicação.
- Preservar filtros na URL quando a página tiver listas relevantes e compartilhar/voltar fizer sentido.
- Filtros não devem sobreviver a troca de organização se forem específicos do contexto anterior.
- Não adicionar command palette global nesta fatia se o conjunto de rotas ainda não estiver estável; pode ser planejada depois.

## 21. QA de design — rotas, viewport e interação

### Rotas para captura obrigatória

- Início pessoal.
- Central de organizações.
- Criação de organização (todas as etapas).
- Seletor de organização aberto e contexto trocado.
- Visão geral da organização.
- Pessoas: lista, busca, menu de membro, perfil.
- Convites: pendentes, expirados, menu, confirmação de aceite.
- Adicionar pessoas: handle/código, QR, link e e-mail.
- Laudos: lista, filtros e estados vazios.
- Detalhe do laudo: leitura, atividade, comentários, anexos e revisão.
- Compartilhados: recebidos, enviados, permissões e expiração.
- Notificações: painel rápido e página completa.
- Organização: configurações, papéis e atividade.

### Matriz de ambiente

- Desktop: 1280 e 1440px.
- Tablet: 768 e 1024px.
- Mobile: 320, 360, 390 e 430px.
- Tema claro e escuro.
- Idiomas já suportados pelo produto; validar strings longas e labels traduzidos.
- FX ligado/desligado e movimento reduzido.
- Mouse, toque e teclado.
- Zoom 200% e fonte ampliada.

### QA funcional visual

- Todos os três-pontos abrem o menu correto e não ficam cortados.
- Todos os botões têm ação real, navegação válida ou estado desabilitado explicado.
- Todas as tabs mudam o conteúdo e preservam o estado previsto.
- Modais fecham por botão/Escape quando aplicável e retornam foco.
- Drawer e menu não cobrem cabeçalhos/controles sem possibilidade de recuperar foco.
- Nenhuma linha/tabela estoura no mobile.
- Nenhum conteúdo depende de hover.
- Estados loading/error/empty existem nas telas de lista.
- Navegação ativa corresponde à rota atual e a hierarquia é compreensível.
- Troca de organização limpa contexto visual antigo e nunca deixa a tela parecer pertencer à organização errada.
- Não há e-mail, documento ou atividade fictícia apresentada como dado real.

### Gate visual da PR

- Capturas antes/depois nas rotas alteradas.
- Revisão desktop/mobile e claro/escuro.
- Revisão por uma pessoa do fluxo completo, sem pular etapas.
- Build/testes da branch e preview READY no SHA final, quando disponíveis.
- A PR continua Draft até a revisão humana e QA final.

## 22. Plano de execução visual por fatias

O agente deve escolher a ordem final depois da auditoria local. Esta é a ordem de referência, não uma ordem para duplicar trabalho já feito:

### Fatia A — Shell e navegação
- Inventariar rotas existentes.
- Implementar/adaptar seletor de organização.
- Reduzir navegação mobile para quatro destinos + Mais.
- Agrupar navegação desktop e corrigir breadcrumb/contexto ativo.
- Validar transições e estado ativo.

### Fatia B — Central e criação de organizações
- Implementar/adaptar central de organizações.
- Wizard de criação de organização e presets.
- Estados vazios, validação visual e resumo.
- Não habilitar criação real sem fluxo existente confirmado.

### Fatia C — Pessoas e convites
- Gestão de pessoas, busca, filtros, perfil e menus.
- Tela de adicionar pessoas com métodos de descoberta.
- Lista e detalhe de convites.
- Confirmação de aceite com retorno pós-login.
- Ações não suportadas permanecem desabilitadas e explicadas.

### Fatia D — Visão geral e notificações
- Dashboard da organização com filas acionáveis.
- Centro de notificações e atividade.
- Remover demonstrações do shell final.
- Não inventar eventos/counters.

### Fatia E — Laudo colaborativo
- Lista e filtros.
- Detalhe/leitor e metadados.
- Atribuição/revisão e comentários.
- Versões e comparação.
- Escopo pessoal/organização/compartilhado inequívoco.

### Fatia F — Polimento e QA
- Responsividade, acessibilidade, idiomas, temas e FX.
- Corrigir overflow, foco, densidade, empty states e menus.
- Capturas e relatório de QA.
- Atualizar a PR sem mesclar ou publicar em produção.

## 23. Critérios de aceite do design

- [ ] O checkout local foi auditado antes de iniciar mudanças; nenhum trabalho local foi descartado.
- [ ] Existe relatório de reconciliação de funcionalidades já feitas, parciais, ausentes e bloqueadas.
- [ ] Conta, organização e trabalho têm hierarquia visual e navegação distintas.
- [ ] A organização ativa é visível em todas as telas protegidas.
- [ ] A navegação mobile não contém oito destinos comprimidos.
- [ ] Central e wizard de organização têm fluxos completos e estados coerentes.
- [ ] Pessoas, convites e solicitações têm listas e perfis distintos.
- [ ] Os métodos de descoberta têm interface coerente e o utilizador entende a diferença entre perfil e convite.
- [ ] Menus de três pontos abrem, são acessíveis e não contêm opções inertes.
- [ ] Atribuição, revisão e aprovação são compreensíveis visualmente.
- [ ] O detalhe do laudo mostra status, escopo, responsável, arquivos e atividade sem sobrecarga.
- [ ] Pastas pessoais, de organização e compartilhadas são identificadas claramente.
- [ ] Notificações são separadas da atividade/auditoria.
- [ ] Não há dados fictícios que pareçam reais nem sucesso simulado.
- [ ] Componentes respeitam design tokens, temas, movimento reduzido e idioma.
- [ ] Todos os fluxos passam na matriz responsiva e teclado/toque.
- [ ] Screenshots e relatório de QA foram anexados/descritos na PR.

## 24. Riscos e decisões de design a evitar

- Não transformar “organização” em sinônimo de “empresa” no texto de toda tela; usar linguagem compreensível, mas consistente.
- Não exigir que todos criem organização durante o cadastro.
- Não tratar QR como uma experiência mágica sem contexto ou fallback digitável.
- Não transformar cada ação em um menu de três pontos; ações frequentes precisam estar visíveis.
- Não colocar todas as telas em tabs só para reduzir rotas. Tabs são para conteúdo irmão dentro da mesma tarefa.
- Não usar dashboard com gráficos e contadores sem ação associada.
- Não misturar notificações pessoais e eventos de auditoria.
- Não usar cor como única distinção para status, papel ou escopo.
- Não esconder todas as ações de colaborador/leitor; mostrar o que a pessoa pode fazer, remover só ações vedadas.
- Não tornar o design dependente de backend inexistente; estados de indisponibilidade precisam ser claros.
- Não duplicar o mesmo conteúdo em vários menus/atalhos sem uma razão de navegação.
- Não sacrificar acessibilidade em nome de animação, densidade ou efeitos visuais.

## 25. Pesquisa e referências de design

Pesquisa consultada em 3 de dezembro de 2026. As referências abaixo sustentam padrões de navegação adaptativa, menus, dados e acessibilidade; não determinam o branding específico do Laudo Rápido.

1. **W3C WCAG 2.2:** referência normativa de acessibilidade, foco, contraste e interação. https://www.w3.org/TR/WCAG22/
2. **WAI-ARIA APG — Menu Button:** abertura, foco, teclado, Escape e retorno de foco para menus de ações. https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/
3. **WAI-ARIA APG — Menu and Menubar:** navegação por setas, itens, separadores e comportamento dos menus. https://www.w3.org/WAI/ARIA/apg/patterns/menubar/
4. **WAI-ARIA APG — Combobox:** busca com sugestões, setas, Enter e Escape; útil para @handle/código e seleção de pessoas. https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
5. **WAI-ARIA APG — Tabs:** comportamento de tabs e navegação por teclado. https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
6. **Carbon Design System — Menu guidelines (atualizado em 30 set. 2026):** uso de menus para ações contextuais, agrupamento e limite de tamanho para evitar sobrecarga. https://www.carbondesignsystem.com/building-blocks/core/components/menu/guidelines
7. **Carbon Design System — Menu buttons (atualizado em 28 set. 2026):** distinção entre menu de página e overflow de linha/card. https://www.carbondesignsystem.com/building-blocks/core/components/menu-buttons/guidelines
8. **Carbon Design System — Data table usage:** menus persistentes em toque, foco/hover e organização de ações em tabelas. https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/components/data-table/usage.mdx
9. **Android Developers / Material adaptive navigation:** adaptar drawer, rail ou bottom bar à largura e ao espaço disponível, em vez de encolher o mesmo layout em todos os dispositivos. https://developer.android.com/guide/navigation/responsive/config-changes
10. **Material adaptive layout guidance:** usar classes de largura, margens e layouts flexíveis em vez de fixar tamanhos rígidos. https://developer.android.com/codelabs/adaptive-material-guidance

### Síntese aplicada ao produto

- A navegação é adaptativa por espaço disponível; desktop e mobile não devem ter a mesma quantidade de itens visíveis.
- Menus são para ações ocasionais e contextuais, não para esconder as tarefas principais.
- Busca de pessoas é um combobox acessível, com resultados mínimos e estados explícitos.
- Tabs são subnavegação de conteúdo irmão, não substituem hierarquia de páginas.
- A organização ativa precisa permanecer visível para reduzir ações feitas no contexto errado.
- Dados tabulares devem preservar ação visível em touch; não depender de hover para revelar controles.
- Foco, contraste, teclado e movimento reduzido fazem parte do design final, não de um passe opcional posterior.

---

**Instrução final ao agente:** primeiro faça a reconciliação do trabalho local e reporte o que já está pronto. Depois implemente apenas lacunas visuais confirmadas, em fatias pequenas, preservando componentes e rotas bons. Não desenvolver backend nesta fase, não criar sucesso fictício e não marcar a PR pronta antes de screenshots e QA humano.


## 26. Revisão crítica e decisões que condicionam a implementação

A revisão técnica consolidada está em [docs/PR40-AUDITORIA-CRITICA-PLANO-E-BLOQUEADORES.md](./PR40-AUDITORIA-CRITICA-PLANO-E-BLOQUEADORES.md). Este plano continua sendo uma especificação de UX/UI; a auditoria separa as correções de backend e segurança que precisam ocorrer antes de ativar as interações.

### Rotas e linguagem
- Rota visual canônica recomendada para a lista: \`/organizacao/pessoas\`.
- Manter \`/organizacao/membros\` como alias/redirect durante compatibilidade com documentação e APIs legadas.
- A API atual \`/api/v1/organizacao/membros\` é um contrato separado da rota visual e não deve ser alterada apenas para padronizar o rótulo.
- Usar “Pessoas” no menu e na interface. “Membership” e “membro” são termos internos de domínio, não títulos de navegação obrigatórios.
- \`/conta/equipe\` deve continuar como redirect de compatibilidade, não uma segunda tela de gestão.

### Limites que a UI precisa respeitar
- O código remoto já persiste papel, prioridade e status de membros, mas o convite/aceite/transferência não está completo. A tela deve distinguir essas capacidades sem chamar tudo de demonstração.
- O seletor multi-organização permanece apenas planejado até existir membership por organização e resolução de contexto server-side. Não simular a troca de tenant com estado local.
- O rótulo “Pessoal” precisa corresponder à autorização por proprietário no servidor. Não mostrar pasta pessoal como privada enquanto APIs ainda a filtrarem somente por empresa.
- O status “Compartilhado” deve ser apresentado como indicador de acesso, não como etapa do ciclo de vida do laudo.
- Não exibir e-mail de membro como identificador primário; a API também precisa aplicar a política de privacidade, pois esconder na tela não protege o dado.
- Suspensão, remoção, transferência, compartilhamento, aprovação e exclusão só podem aparecer como ações ativas quando o serviço server-side verificar permissão e registrar o resultado.

### Regras de fluxo que faltavam
- Toda troca de organização deve validar alterações não salvas, limpar filtros/cache/seleção do contexto anterior e bloquear conteúdo até a nova organização ser confirmada.
- Toda confirmação de ação destrutiva precisa identificar o objeto e o impacto. A confirmação não pode prometer que a operação foi concluída antes da resposta do servidor.
- A pessoa que aceita um convite deve ver organização, convidador, papel, conta atualmente autenticada e validade antes de confirmar.
- O detalhe de laudo precisa diferenciar autor, responsável, revisor, aprovador e pessoas com acesso. São relações diferentes, não rótulos intercambiáveis.
- Conflito de edição precisa mostrar versão atual, versão local e opções de comparação/recuperação; não oferecer botão “Salvar mesmo assim” que sobrescreva silenciosamente.


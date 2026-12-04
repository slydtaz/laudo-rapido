# PR #40 — Auditoria crítica, lacunas e plano de fechamento

> **Objetivo:** transformar os planos existentes em uma sequência executável, com riscos priorizados, critérios verificáveis e decisões explícitas. Este documento complementa o roadmap, a especificação de organizações e o plano de UX/UI. Ele não declara que as correções abaixo já foram implementadas.

- Auditoria da branch remota: 3 de dezembro de 2026 (America/Bahia).
- Branch analisada: \`integration/doop-semi-main\`.
- HEAD observado no início da auditoria: \`2b442b7406ce77ad6d5126666ba404b1c74e595f\`.
- PR #40: aberta, Draft, base \`main\`; não mesclada.
- Escopo da inspeção: fontes e migrações disponíveis na branch remota, documentos da PR, testes e status associado ao HEAD.
- Limitação: o checkout local do agente pode conter alterações ainda não enviadas. Este documento não substitui a inspeção local obrigatória descrita no plano de design.

## 1. Resultado executivo

A PR avançou de um redesign visual para uma mudança de produto e arquitetura. A branch já contém autenticação, migrações de pastas/comentários/organização, serviços e APIs de gestão de membros. Os planos anteriores ainda descrevem parte desse trabalho como futuro ou estritamente visual.

A conclusão principal é que **não se deve habilitar multiusuário geral nem ampliar o acesso a laudos antes de corrigir autorização por membro e por recurso**. O isolamento por empresa/tenant é necessário, mas não é suficiente quando várias pessoas compartilham a mesma empresa.

### Estado de validação observado

- O HEAD consultado tinha um status Vercel concluído com sucesso.
- A execução de CI associada ao HEAD estava concluída com conclusão \`success\`.
- Isso não substitui inspeção dos logs para confirmar quais etapas e quantos testes foram executados, nem prova que o navegador foi revisado manualmente.
- QA manual com screenshots, teclado, toque, temas e viewports continua sendo um gate separado.
- A descrição da PR contém números de testes e referências a commits anteriores. Esses números devem ser tratados como histórico, não como evidência do HEAD atual.

## 2. Bloqueadores P0 — antes de liberar colaboração real

P0 significa que o fluxo não deve ser habilitado para usuários reais até a correção e a aprovação de testes negativos.

### P0-01 — Membro suspenso ainda passa pelo gate geral

**Evidência observada**

- \`src/lib/auth/acesso.ts\`: \`acessoDaSessao()\` consulta e-mail e empresa do usuário, compara a empresa com a sessão e verifica a allowlist.
- Essa consulta não seleciona nem valida \`statusMembro\`.
- \`src/app/(app)/layout.tsx\` usa \`exigirAcesso()\` como gate do grupo protegido.
- \`src/lib/organizacao/service.ts\` verifica o status ativo em \`papelDoUsuario()\`, mas esse caminho é usado para operações específicas de gestão, não como gate de todas as rotas.

**Risco**

Um membro suspenso pode continuar acessando o aplicativo por uma sessão válida. Suspender no painel de equipe não equivale, hoje, a revogar o acesso global.

**Correção obrigatória**

1. Centralizar a resolução de identidade, organização ativa e membership em uma única função server-side.
2. Rejeitar membership inexistente, suspenso, removido ou inválido em todas as rotas protegidas.
3. Invalidar ou tornar inutilizáveis sessões antigas após suspensão, remoção, troca de senha e eventos de segurança relevantes.
4. Fazer APIs e páginas server-side compartilharem a mesma política; middleware e interface não são autorização.
5. Retornar códigos neutros e consistentes, sem revelar a existência de outras organizações.

**Testes bloqueadores**

- Suspender um usuário com sessão ativa e tentar acessar página, API, download e endpoint de comentário.
- Remover membership durante sessão aberta e repetir as tentativas.
- Confirmar que o proprietário e outros membros continuam funcionando.
- Confirmar que o navegador não consegue reativar o usuário alterando estado local.

### P0-02 — Pastas pessoais não são privadas dentro da mesma empresa

**Evidência observada**

- \`src/lib/pastas/service.ts\`: \`listarPastas(empresaId)\` lista todas as pastas da empresa.
- \`buscarPasta()\`, renomear, mover e excluir validam principalmente ID e empresa, sem exigir proprietário para o escopo pessoal.
- \`criarPasta()\` aceita \`escopo = equipe\` sem uma verificação de capacidade administrativa no serviço.
- \`moverVisitaParaPasta()\` valida que a pasta e a visita pertencem à mesma empresa, mas não verifica se o usuário pode acessar ambos os recursos ou se a combinação de escopos é permitida.

**Risco**

O campo visual “Pessoal” não garante privacidade. Um membro pode listar, renomear, mover ou excluir uma pasta pessoal de outro membro quando conhece ou obtém seu identificador e passa pelo acesso geral do tenant.

**Correção obrigatória**

1. Definir uma regra única de visibilidade: pasta pessoal é acessível ao proprietário e a papéis explicitamente autorizados; pasta de equipe é acessível conforme política da organização.
2. Aplicar a regra a listar, buscar, criar, renomear, mover, excluir e listar conteúdo.
3. Verificar a permissão da pasta de origem, da pasta de destino e do documento antes de mover.
4. Impedir que alguém converta uma pasta pessoal de outra pessoa em pasta de equipe, ou o contrário, por PATCH.
5. Auditar acesso administrativo excepcional a conteúdo pessoal.
6. Não tratar ser membro da empresa como autorização implícita para consultar todos os dados pessoais.

**Testes bloqueadores**

- Usuário A cria pasta pessoal; usuário B da mesma empresa não pode listar, abrir, renomear, mover ou excluir.
- Gestor não recebe acesso automático ao conteúdo pessoal sem política explícita.
- Pasta de equipe é acessível só aos papéis previstos.
- Movimentação entre pastas incompatíveis é negada sem alteração parcial.

### P0-03 — Laudos/visitas têm autorização por tenant, não por proprietário ou concessão

**Evidência observada**

- \`src/lib/visita/service.ts\`: \`criarVisita()\` não preenche \`criadoPor\`, embora a coluna exista na migration 0006 e no schema.
- \`listarVisitas(empresaId)\` lista todas as visitas da empresa.
- \`atualizarVisita()\` valida empresa e bloqueia status entregue, mas não valida autor, responsável, papel ou grant do recurso.
- \`src/app/api/v1/visitas/[id]/route.ts\` chama atualização e movimentação usando somente a empresa da sessão.

**Risco**

Um membro pode editar rascunhos/sincronizados de outro membro dentro do mesmo tenant. A atribuição visual e o escopo pessoal/equipe não garantem autorização no servidor.

**Correção obrigatória**

1. Preencher \`criadoPor\` em toda criação online e sincronização offline, usando identidade autenticada do servidor, nunca um ID enviado pelo cliente.
2. Definir proprietário, responsável atual, revisores e grants de acesso como conceitos diferentes.
3. Criar política central para \`read\`, \`update\`, \`delete\`, \`comment\`, \`review\`, \`approve\`, \`export\` e \`share\`.
4. Definir o padrão inicial como privado ao autor, com acesso à equipe apenas por escopo explícito ou política visível e auditável.
5. Validar cada operação no servidor, inclusive download de anexos e exportação.
6. Fazer updates compostos em transação. Hoje um PATCH que atualiza dados e depois tenta mover a visita pode executar a primeira parte e falhar na segunda.
7. Manter a idempotência offline por \`clientId\`, mas vincular o registro ao usuário autenticado e à organização validada.

**Testes bloqueadores**

- Membro B não edita, comenta, move, exporta ou compartilha documento privado de A.
- Acessos explícitos concedem somente as ações autorizadas.
- Revogar grant retira acesso de chamadas seguintes, sem depender do estado do cliente.
- Um PATCH composto falha atomicamente.
- Sincronização offline não permite forjar \`criadoPor\`, empresa, status ou proprietário.

### P0-04 — Regra de papéis tem valor padrão incompatível

**Evidência observada**

- \`src/lib/db/schema.ts\`: \`usuarios.papel\` usa default \`membro\`.
- \`src/lib/organizacao/service.ts\`: os papéis válidos são \`proprietario\`, \`admin\`, \`colaborador\` e \`leitor\`.
- \`papelValido()\` converte qualquer valor desconhecido em \`leitor\`.
- \`migrations/0008_organizacao.sql\` também cria a coluna com default \`membro\`.

**Risco**

O banco grava um valor que o domínio não reconhece. O serviço mascara a inconsistência convertendo-o para leitor, o que pode gerar comportamento diferente entre consultas, telas e futuras APIs.

**Correção obrigatória**

1. Escolher um vocabulário canônico e documentá-lo.
2. Migrar os valores antigos de forma explícita, revisando a semântica de cada perfil; não presumir que todo \`membro\` equivale a colaborador ou leitor sem validar a regra.
3. Alterar default, validação e tipos para a mesma enumeração.
4. Tornar valores inválidos um erro de integridade observável em vez de convertê-los silenciosamente em leitor.
5. Adicionar constraint no banco após limpar dados e garantir compatibilidade com a migração.

### P0-05 — Promoção de administrador a proprietário e corrida do último proprietário

**Evidência observada**

- \`atualizarMembro()\` permite a proprietário ou administrador editar o papel do alvo.
- Não há regra explícita impedindo que um administrador defina \`papel = proprietario\`.
- A proteção do último proprietário faz uma consulta e depois um update sem transação com bloqueio que serialize a operação.

**Risco**

Administrador pode promover contas a proprietárias sem uma transferência controlada. Duas mudanças concorrentes podem passar pela verificação do último proprietário e deixar a organização sem proprietário ativo.

**Correção obrigatória**

1. Somente um proprietário atual pode iniciar transferência de propriedade.
2. Exigir step-up de autenticação para transferência, confirmação explícita do destinatário e trilha de auditoria.
3. Fazer contagem, bloqueio e alteração na mesma transação, usando lock adequado ou estratégia equivalente no banco.
4. Considerar constraint/trigger como defesa adicional, não como substituto da autorização.
5. Impedir remoção, suspensão ou rebaixamento do último proprietário.
6. Definir o que acontece se o proprietário perder acesso, falecer, abandonar a conta ou não puder ser contatado: processo de recuperação com prova, revisão e auditoria.

### P0-06 — Nome da organização é alterável pelo endpoint de perfil pessoal

**Evidência observada**

- \`src/app/api/v1/conta/route.ts\` recebe \`nome\` e \`empresa\` no mesmo PATCH.
- \`src/lib/auth/conta.ts\`, em \`atualizarNome()\`, atualiza o nome do usuário e o nome da empresa vinculada sem verificar se a pessoa é proprietária ou administradora.
- A tela de conta inclui o campo de empresa, apesar da intenção de separar conta e organização.

**Risco**

Qualquer conta que passe pelo gate atual pode renomear a organização compartilhada, sem possuir papel de gestão.

**Correção obrigatória**

1. PATCH de perfil pessoal altera somente atributos da pessoa.
2. Criar endpoint/serviço separado para configurações da organização.
3. Exigir permissão específica \`organization.settings.update\` no servidor.
4. Registrar autor, valor anterior, valor novo, horário e contexto da organização.
5. Remover o campo de empresa do formulário pessoal; oferecer link para as configurações da organização quando aplicável.

### P0-07 — Não existe membership multi-organização no modelo atual

**Evidência observada**

- \`usuarios\` possui um único \`empresaId\`.
- \`sessoes\` guarda \`empresaId\` como contexto fixo.
- O gate geral compara empresa da sessão com empresa atual do usuário.
- A especificação de organizações propõe uma tabela de associação, mas ela ainda não está no schema consultado.

**Risco**

A interface de múltiplas organizações, o seletor e as regras de papéis por organização não podem ser ativados de forma real usando o vínculo atual. Tentar simular a troca apenas no cliente seria inseguro.

**Correção obrigatória**

1. Introduzir membership conta-organização com unicidade por par usuário/organização.
2. Mover papel, status e prioridade para a associação.
3. Resolver a organização ativa a partir de sessão/contexto validado pelo servidor.
4. Validar membership ativo em cada request e invalidar caches ao trocar contexto.
5. Manter compatibilidade durante a migração; não remover o vínculo legado até concluir backfill e teste de leitura/escrita.
6. Não exibir seletor como funcional antes de o caminho completo server-side existir.

## 3. P1 — lacunas importantes para fechar antes da primeira versão colaborativa

### P1-01 — Listagem de membros expõe e-mail sem política de leitura

A rota GET \`/api/v1/organizacao/membros\` exige apenas o gate geral e devolve o DTO com e-mail. O fato de a interface esconder a ação de gestão para alguns papéis não protege a API.

Definir permissões distintas para consultar lista, ver perfil, ver e-mail e administrar. Por padrão, devolver nome, handle e papel mínimo; revelar e-mail apenas quando necessário para a função e autorizado. Testar a resposta bruta da API, não apenas o que a tela renderiza.

### P1-02 — Cadastro cria uma empresa automaticamente

\`criarContaComSenha()\` cria empresa e usuário na mesma transação usando o campo empresa do cadastro. \`vincularOuCriarGoogle()\` cria uma empresa chamada “Minha empresa” quando não encontra a conta.

Isso conflita com a direção de separar conta, organização e entrada por convite. Definir explicitamente:
- conta individual sem organização;
- organização criada voluntariamente depois do cadastro;
- aceitação de convite para organização existente;
- eventual organização pessoal criada automaticamente, somente se o produto realmente precisar e com nomenclatura/semântica documentadas.

Não manter duas jornadas incompatíveis entre senha e Google.

### P1-03 — Membership não pode conceder acesso universal a documentos

Formalizar a diferença entre:
- membership: pertencer à organização;
- escopo: pessoal, equipe ou compartilhado;
- grant: permissão concedida a uma pessoa ou grupo em um documento;
- atribuição: quem está responsável por executar;
- revisão/aprovação: função no workflow, que não é sinônimo de ser administrador.

Definir regra default-deny e um serviço de autorização único. A matriz deve ser aplicada nos endpoints, downloads, comentários, notificações, busca e exportação.

### P1-04 — Convites ainda são fluxo futuro

A PR possui telas demonstrativas e botões desabilitados. Antes de habilitar:
- Máquina de estados: criado, pendente, aceito, recusado, expirado e revogado.
- Convite nominal vinculado ao destinatário; convites por link com papel fixo e baixo privilégio.
- Token aleatório, hash persistido, validade, revogação, uso máximo e rate limit.
- Preview não consome o convite.
- Aceite exige sessão autenticada e confirmação explícita.
- Não criar membership duplicado em dois submits simultâneos.
- Link/QR precisa mostrar organização, convidador, papel e validade antes da confirmação.
- Resposta não deve permitir descobrir se um e-mail possui conta.
- Reenvio/regeneração invalida o segredo anterior quando aplicável.

A especificação de QR deve considerar risco de phishing e troca indevida de contexto: RFC 10027 (2026) recomenda avaliar os riscos de fluxos cross-device e aplicar controles de vínculo explícito, validade curta, uso limitado, proteção contra abuso e educação contextual. Um QR de convite não é uma prova de identidade nem um mecanismo de login.

### P1-05 — Ciclo de vida do laudo e compartilhamento estão misturados

Na demonstração, “Compartilhado” aparece como status do laudo ao lado de “Rascunho” e “Concluído”. Compartilhamento é uma relação de acesso, não necessariamente um estado de workflow.

Separar:
- status documental: rascunho, em revisão, correções solicitadas, aprovado, concluído/entregue, arquivado;
- estado de acesso: privado, compartilhado com pessoas, disponível à equipe conforme política;
- estado de entrega: não exportado, exportado, entregue, revogado quando aplicável.

Definir transições válidas, ator autorizado, versão afetada e evento registrado.

### P1-06 — Versionamento, concorrência e revisão ainda não têm contrato

O plano descreve revisão e histórico, mas falta estabelecer o contrato para edição concorrente:
- Cada versão tem ID, número, autor, data, motivo e snapshot/hash do conteúdo.
- Atualização deve enviar versão-base ou ETag.
- Conflito deve retornar estado recuperável (por exemplo, 409) sem sobrescrever a revisão de outra pessoa.
- Aprovação referencia uma versão exata e fica inválida quando uma nova revisão é criada.
- Comentários devem apontar para documento e, quando possível, versão/seção; menções não podem revelar documento ao usuário sem permissão.
- Entrega/exportação registra a versão exata utilizada.

### P1-07 — Modelo de laudo e modelo de visita ainda coexistem sem estratégia fechada

O código atual usa \`visitas\` e \`modelos_visita\`; os documentos planejam \`laudos\`, \`modelos_laudo\` e versões. Antes de criar uma segunda fonte de verdade:
1. Definir se “visita” é um tipo de laudo ou um agregado legado de captura.
2. Mapear campos, fotos, assinaturas, comentários, tokens públicos e dados offline.
3. Escolher uma estratégia: manter legado com adaptador, migrar gradualmente ou criar novo agregado com ownership claro.
4. Impedir que o mesmo documento tenha versões conflitantes em dois modelos de persistência.
5. Definir como reverter uma migração e como garantir leitura dos registros antigos.

### P1-08 — Criação offline precisa preservar identidade e integridade

O campo clientId já ajuda na idempotência. Falta fechar:
- vínculo de autor no servidor;
- chave de idempotência escopada a usuário e organização;
- validade de sessão no momento do sync;
- comportamento após suspensão ou remoção;
- tratamento de duplicidade e replay;
- resolução de conflito entre cópia local e remota;
- indicação visual de “salvo neste dispositivo” versus “sincronizado”.
Não declarar sincronizado antes da confirmação da API.

### P1-09 — Anexos ainda são seleção local, não upload seguro

Antes do upload real, definir:
- bucket privado e chaves sem informação pessoal;
- validação de extensão, MIME declarado e assinatura binária;
- tamanho, quantidade, quota e limites de processamento;
- proteção contra arquivos poliglotas, arquivos ativos, conteúdo malicioso e metadados;
- URL assinada curta, autorização no momento de emitir e baixar;
- varredura/isolamento quando aplicável;
- retenção, remoção, substituição e vínculo com versão do documento;
- autorização independente para preview, download e exportação.

### P1-10 — Auditoria não é feed de atividade

Criar um registro de auditoria estruturado e protegido contra alteração comum. Separar:
- auditoria de segurança e administração;
- atividade visível da organização;
- notificações direcionadas à pessoa;
- comentários/conversa.

Registrar ator, organização, ação, recurso, horário, resultado, origem e correlação; não colocar conteúdo sensível completo em logs. Definir retenção e acesso a esses registros.

### P1-11 — Rotas e nomenclatura divergem entre os documentos

A especificação de organizações utiliza \`/organizacao/membros\`; o plano de design utiliza \`/organizacao/pessoas\`. A rota atual é \`/organizacao\` e \`/conta/equipe\` redireciona para ela.

**Decisão recomendada:** adotar “Pessoas” como rótulo visível e uma rota canônica única, preferencialmente \`/organizacao/pessoas\`; manter \`/organizacao/membros\` como alias/redirect durante compatibilidade. Documentar API separadamente. Se a implementação já tiver outra convenção local, atualizar todos os documentos antes de codificar, em vez de duplicar telas.

### P1-12 — Exclusão de conta e saída de organização precisam de jornadas diferentes

A exclusão de conta não pode apagar a organização de outras pessoas nem os documentos que tenham obrigação de retenção. Especificar:
- sair de organização sem excluir a conta;
- remover membro por administrador;
- transferir propriedade antes de o proprietário sair;
- encerrar organização e tratar dados/membros;
- excluir conta, exportar dados e tratar registros compartilhados;
- retenção/anônimização e bloqueio temporário de exclusão quando existir disputa/obrigação legítima.
Todas as jornadas exigem preview do impacto, reautenticação, confirmação e auditoria.

## 4. Modelo-alvo recomendado

Não implementar tudo de uma vez. Usar o modelo como destino e migrar em etapas compatíveis.

### Identidade e organização

- \`usuarios\`: identidade e preferências individuais.
- \`empresas\` (ou nome de domínio “organizações”): entidade da organização atual, preservando o nome físico legado no primeiro momento para reduzir risco.
- \`organizacao_membros\`: usuário, organização, papel, status, prioridade, data de entrada e metadados de associação; unique(user_id, organization_id).
- \`sessoes\`: identidade da sessão; contexto de organização ativa validado no servidor ou vínculo selecionado com proteção contra troca de contexto.
- Papel da plataforma (\`platform_admin\`) separado de papel dentro da organização. Nunca inferir administrador global a partir de proprietário de organização.

### Documentos e acesso

- Manter \`visitas\` como legado até haver mapeamento completo.
- Definir agregado canônico de documento; se for chamado \`laudos\`, usar adaptadores para legado e não duplicar escrita.
- \`laudo_versoes\`: snapshots/versionamento imutável, autor, número, hash e motivo.
- \`laudo_acessos\`: grants por usuário/grupo, capacidades e expiração/revogação.
- \`anexos_laudo\`: metadados seguros e chave privada de armazenamento.
- \`eventos_auditoria\`: ações sensíveis e administrativas.
- Pastas com escopo e propriedade explícitos; definir herança e exceções sem tornar a ACL impossível de entender.

### Princípios de autorização

1. Negar por padrão.
2. Verificar autorização em cada operação no servidor.
3. Separar autenticação, membership, escopo e grant de recurso.
4. Nunca usar UI, menu oculto, ID difícil de adivinhar ou token presente no browser como autorização.
5. Usar respostas que não revelem existência de recursos fora do escopo.
6. Revalidar permissões em download, exportação, notificação, busca e ações em lote.
7. Registrar operações administrativas e mudanças de permissão.
8. Ter testes negativos para cada política.

### Matriz inicial de capacidade

| Capacidade | Proprietário | Admin | Colaborador | Leitor |
|---|---:|---:|---:|---:|
| Ver organização e conteúdo público interno | Sim | Sim | Sim | Sim |
| Alterar nome/políticas da organização | Sim | Conforme política | Não | Não |
| Convidar pessoas | Sim | Sim, dentro do limite | Não por padrão | Não |
| Alterar papel de membro | Sim | Não promove proprietário | Não | Não |
| Transferir propriedade | Sim, somente fluxo dedicado | Não | Não | Não |
| Criar documento | Sim | Sim | Sim | Não |
| Editar documento próprio/atribuído | Conforme grant | Conforme grant | Conforme grant | Não |
| Ler documento privado de outro membro | Somente grant/política explícita | Somente grant/política explícita | Somente grant | Somente grant |
| Revisar/aprovar documento | Conforme designação | Conforme designação | Conforme designação | Não |
| Exportar/compartilhar | Conforme grant/política | Conforme grant/política | Conforme grant | Não por padrão |
| Gerenciar pasta de equipe | Sim | Sim | Conforme política | Não |
| Administrar auditoria | Sim | Conforme política | Não | Não |

Esta é uma matriz de partida, não uma afirmação sobre as permissões já existentes. A implementação deve traduzir cada célula em capacidades atômicas, não em condicionais espalhadas por componentes.

## 5. Migração em fases, com preservação do legado

### Fase 0 — Inventário e proteção

- Fazer backup verificável e restaurável.
- Registrar HEAD, estado do checkout, arquivos locais, commits não enviados e migrações já aplicadas em cada ambiente.
- Levantar a contagem de usuários por empresa, usuários sem nome, papel desconhecido, visitas sem criadoPor, pastas pessoais sem proprietário e relações órfãs.
- Identificar uso de API, sincronização offline e links públicos existentes.
- Definir plano de rollback e janela de manutenção.

**Saída:** inventário assinado, mapa de compatibilidade e riscos de dados.

### Fase 1 — Corrigir autorização com o schema atual

- Fazer o gate validar status ativo.
- Preencher criadoPor em novas visitas e sync.
- Corrigir isolamento de pastas pessoais/equipe.
- Introduzir autorização por autor/grant nos documentos atuais.
- Separar perfil e nome da organização.
- Corrigir papel default e proteção de último proprietário.
- Reduzir exposição de e-mail na listagem de membros.

**Saída:** testes negativos P0 passando sem ainda oferecer múltiplas organizações.

### Fase 2 — Introduzir membership

- Criar tabela de membership com constraints.
- Fazer backfill de cada usuário para sua empresa atual.
- Validar como papel e status legados serão mapeados.
- Revisar a regra da migration 0008 que transforma a conta mais antiga em proprietário. Não assumir que data de criação prova propriedade legal/operacional; gerar relatório de exceções para confirmação.
- Manter leitura dupla temporária se necessária; ter uma única fonte de escrita definida.
- Migrar APIs e sessões com feature flag.

**Saída:** cada request resolve membership ativo no servidor e a compatibilidade legada passa nos testes.

### Fase 3 — Contexto multi-organização

- Implementar listagem de memberships e seleção do contexto.
- Verificar membership a cada troca e request.
- Limpar estado de query, caches, seleção e rascunhos privados na troca.
- Bloquear destino sem acesso e preservar rascunho antes de navegar.
- Registrar troca de contexto quando relevante para auditoria.

**Saída:** alternância entre duas organizações sem vazamento de dados ou sessão cruzada.

### Fase 4 — Convites e descoberta

- Implementar máquina de estados de convites.
- Implementar destinatário por e-mail/handle sem enumeração.
- Implementar links, QR e código de uso limitado.
- Implementar aceite/recusa explícitos, revogação e expiração.
- Acrescentar limites de abuso e logs.

**Saída:** fluxo completo testado com conta existente, nova conta, e-mail divergente, convite expirado e convite revogado.

### Fase 5 — Grants e colaboração em documentos

- Introduzir ACL/grants de documento.
- Implementar atribuição, revisão, aprovação e comentários por versão.
- Adicionar conflitos otimistas e histórico.
- Separar estado documental do estado de acesso.

**Saída:** colaboração por recurso sem acesso implícito a todos os laudos da organização.

### Fase 6 — Modelos, anexos, exportação e notificações

- Versionar modelos e fixar a versão usada por cada documento.
- Migrar anexos de maneira privada e validada.
- Implementar exportação reproduzível da versão exata.
- Criar notificação e auditoria reais, sem reutilizar fixtures de demonstração.

**Saída:** documento recuperável, auditável e compartilhável com escopos definidos.

### Fase 7 — Privacidade, operação e abertura controlada

- Revisão LGPD, retenção, incidentes, suporte e resposta a titulares.
- Teste de carga, monitoramento, métricas, alertas e restauração.
- Revisão jurídica de modelos sensíveis e do público-alvo.
- Piloto fechado com poucos usuários e organizações.
- Expandir por feature flag, com rollback pronto.

**Saída:** aprovação explícita do responsável pelo produto, segurança e privacidade antes de ampliar acesso.

## 6. Plano de testes que falta acrescentar

### Cenário de referência

Criar ao menos duas organizações e três usuários:
- Usuário A: proprietário da Organização 1.
- Usuário B: colaborador da Organização 1.
- Usuário C: membro da Organização 2, sem associação à Organização 1.

Criar uma pasta pessoal de A, uma pasta de equipe, um documento privado de A, um documento compartilhado com B e um documento da Organização 2.

### Testes negativos obrigatórios

- B não acessa pasta pessoal/documento privado de A.
- C não lê recursos da Organização 1 alterando UUID, query, slug ou corpo da requisição.
- Membro suspenso não acessa endpoint com sessão preexistente.
- Admin não pode criar outro proprietário nem transferir propriedade.
- Duas mudanças simultâneas não removem o último proprietário.
- API de membros não revela e-mail para papéis sem permissão.
- Conta não pode renomear a organização por endpoint de perfil.
- Convite expirado, revogado, consumido ou para outro e-mail não cria membership.
- Replays e submits simultâneos não criam memberships ou grants duplicados.
- QR/link não concede entrada sem confirmação autenticada.
- Revogação de grant impede chamadas futuras e downloads novos.
- Laudo com versão antiga não pode ser sobrescrito silenciosamente.
- Falha no segundo passo de uma operação composta não deixa o primeiro passo persistido.
- Anexo privado não é acessível por URL pública permanente.
- Migração repetida/reensaio não duplica associações nem perde vínculos legados.

### Testes automatizados e QA

- Unitários para política de autorização.
- Integração para API + banco com dois tenants e papéis diferentes.
- Testes de migração com dados representativos e restauração.
- E2E para convite, troca de organização, criação, revisão, compartilhamento e revogação.
- Teste visual em 320, 360, 390, 430, 768, 1024, 1280 e 1440 px.
- Claro/escuro, movimento completo/reduzido, teclado, leitor de tela, zoom 200% e toque.
- Build, lint e suíte de testes no HEAD final, sem reutilizar resultados de SHA anterior.
- Registrar URL do preview, SHA implantado, evidência visual e responsável pela revisão.

## 7. Lacunas de produto e operação ainda sem decisão

Resolver antes de ativar cada área:

| Tema | Decisão necessária | Dono sugerido |
|---|---|---|
| Público-alvo | Profissionais/equipes que podem criar e consultar registros; há usuários menores? | Produto + jurídico |
| Tipos de laudo | Quais modelos podem ser criados no lançamento e quais exigem revisão profissional? | Produto + especialista |
| Assinatura | O que é assinatura de usuário, aceite, assinatura eletrônica e assinatura profissional? | Produto + jurídico |
| Organização pessoal | Toda conta terá uma organização pessoal ou poderá existir sem organização? | Produto |
| Convite | Por padrão, convite nominal ou link compartilhável? | Produto + segurança |
| Visibilidade | Documento privado, equipe ou compartilhado; qual default? | Produto + segurança |
| Aprovação | Quem pode revisar/aprovar e se o autor pode aprovar seu próprio documento? | Produto |
| Retenção | Prazos por categoria, exportação, exclusão e bloqueio legal | Jurídico + privacidade |
| E-mail | Provedor transacional, bounce, entregabilidade e templates | Operação |
| Arquivos | Provedor de storage, scanner, quotas e custos | Engenharia |
| Suporte | Processo de recuperação de proprietário e disputa de acesso | Operação + segurança |
| Billing | Provedor, catálogo, limites, upgrade, downgrade e cancelamento | Produto + financeiro |
| Auditoria | Quem vê, quanto tempo guarda e como exporta | Segurança + privacidade |
| Offline | Quais campos podem existir localmente e como invalidar após suspensão? | Engenharia + produto |

Nenhum plano pago, preço, limite ou promessa de armazenamento deve aparecer como funcional enquanto o catálogo e o enforcement de quotas não estiverem conectados.

## 8. Privacidade, LGPD e público menor de idade

O produto pode processar nomes, contatos, anexos, imagens, assinaturas e eventualmente informações sensíveis dependendo dos tipos de laudo. Não assumir que todos os registros são dados comuns.

Antes do piloto:
- Definir controlador, operadores, finalidades, bases legais por operação e minimização.
- Definir retenção, eliminação, anonimização, exportação e atendimento aos direitos do titular.
- Fazer inventário de dados e mapa de fluxo entre navegador, API, banco, e-mail, storage, logs e provedores.
- Restringir acesso de suporte e fornecedores; registrar acesso administrativo.
- Criptografar dados em trânsito e em repouso, gerenciar segredos e não vazar dados pessoais em logs/analytics.
- Avaliar relatório de impacto à proteção de dados quando o tratamento puder gerar alto risco.
- Criar processo de incidente, triagem, contenção, comunicação, evidência e registro.
- Revisar textos de privacidade e consentimentos com profissional habilitado; consentimento não deve ser escolhido por conveniência quando outra base legal for aplicável.

A Resolução CD/ANPD nº 15/2024 disciplina comunicação de incidentes relevantes e registros. Incorporar seus prazos e critérios ao runbook, confirmando a versão vigente com jurídico no momento do lançamento.

Se o serviço for direcionado a crianças/adolescentes ou provavelmente acessado por esse público, avaliar especificamente a Lei 15.211/2025 (ECA Digital), sua vigência e regulamentação aplicável. A aplicabilidade não pode ser presumida apenas porque um documento pode conter dados de menor; depende do desenho do serviço, público provável e tratamento. Dados de crianças e adolescentes exigem avaliação do melhor interesse e das regras aplicáveis.

## 9. Correções nos próprios documentos e nomenclatura

1. Roadmap: a seção 16 estava descrevendo NudaUI Gradient Mesh e efeitos Shine/Pushable, mas o código atual da branch tem canvas procedural em \`src/components/AmbientEffects.tsx\`, com quatro cores, ruído suave, limite de 30 FPS, limite de DPR, pausa em aba oculta e respeito a movimento reduzido. Os botões primários usam Neon Border + Glow Pulse no CSS. Corrigir o texto antigo para não orientar o agente a implementar efeitos já substituídos.
2. Organizações: alinhar \`/organizacao/pessoas\` e \`/organizacao/membros\`; escolher uma rota canônica e aliases.
3. Workspace: os papéis, prioridades e status já são persistidos pela API; convites, aceite e transferência permanecem pendentes.
4. Laudos: lista, leitor, modelos, anexos e compartilhamentos presentes na PR ainda usam fixtures/demonstrações em partes importantes; não os descrever como fluxo real.
5. Navegação: oito destinos continuam na navegação mobile por rolagem horizontal; a sugestão quatro + “Mais” é uma proposta de melhoria, não algo já feito.
6. Não chamar dashboard ou contador com dados de exemplo de métricas reais.
7. Descrever cada botão como ativo, desabilitado com motivo, ou apenas navegação. Não deixar protótipos parecerem operações concluídas.

## 10. Critérios de saída para a PR #40

A PR pode sair de Draft somente quando:
- [ ] O checkout local tiver sido reconciliado e o trabalho não enviado preservado.
- [ ] Os planos não contradisserem o código atual.
- [ ] Cada P0 estiver corrigido ou explicitamente isolado por feature flag que impeça o acesso real.
- [ ] Testes negativos P0 passarem no banco de teste.
- [ ] Migrações forem testadas em cópia representativa do banco e tiverem plano de rollback.
- [ ] Nenhum endpoint confiar em esconder controles no frontend.
- [ ] Dados fictícios estiverem claramente identificados e fora de fluxos que pareçam produção.
- [ ] QA visual manual estiver anexado para desktop/mobile, claro/escuro, toque, teclado e movimento reduzido.
- [ ] CI e preview corresponderem exatamente ao HEAD que será revisado.
- [ ] Pelo menos outra pessoa revisar autorização, migrações e exclusão/compartilhamento.
- [ ] A descrição da PR for atualizada com hashes e resultados do HEAD, sem números herdados de execuções anteriores.
- [ ] Houver revisão de privacidade e jurídica para as categorias de documento que serão liberadas.

**Não mesclar, não promover para produção e não abrir cadastro geral apenas porque o build está verde.** Build verde demonstra que o código compila e os testes configurados passaram; não prova isolamento de dados, autorização correta ou adequação jurídica.

## 11. Fontes de referência para a etapa de fechamento

- OWASP Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- OWASP Access Control Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Access_Control_Cheat_Sheet.html
- OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- RFC 10027 — Best Current Practice for Security of Cross-Device Flows (2026): https://www.rfc-editor.org/rfc/rfc10027.html
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- LGPD, Lei 13.709/2018: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm
- ANPD, Resolução CD/ANPD nº 15/2024: https://www.gov.br/anpd/pt-br/assuntos/legislacao
- Lei 15.211/2025 — ECA Digital: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm
- ANPD — ECA Digital: https://www.gov.br/anpd/pt-br/assuntos/eca-digital


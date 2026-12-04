# PR #40 — Organizações, equipes e descoberta segura de usuários

> **Status:** especificação de produto/UX e handoff técnico. Esta atualização não habilita convites, descoberta pública, links de entrada ou alterações administrativas no backend. As ações só devem ser ativadas quando as APIs e os testes de autorização correspondentes estiverem prontos.

## 1. Decisão de produto: conta, organização e equipe são coisas diferentes

A conta representa a identidade individual da pessoa. A organização representa um espaço de trabalho independente, com nome, configurações, documentos, membros, papéis e políticas. A equipe é a relação entre uma organização e as contas que pertencem a ela.

Regras fundamentais:

- Criar uma conta não deve obrigar a pessoa a criar uma organização.
- Criar uma organização não deve criar contas fictícias para preencher a equipe.
- Uma conta pode participar de várias organizações, com papéis diferentes em cada uma.
- A pessoa pode criar uma organização, aceitar convite para outra ou continuar usando uma área pessoal sem organização.
- O criador entra como primeiro proprietário da organização. A propriedade é uma associação de membro, não um atributo global da conta.
- Alternar a organização ativa muda o contexto de trabalho. Não muda a identidade, o e-mail ou as configurações pessoais da conta.
- Remover uma pessoa de uma organização não exclui sua conta nem apaga automaticamente os dados que ela possui em outros contextos.

### Organização como preset de equipe

Na criação, oferecer modelos iniciais de configuração, não planos rígidos nem limites artificiais de pessoas:

| Preset | Configuração inicial |
|---|---|
| Pessoal | Proprietário e área privada; convites podem ser adicionados depois |
| Pequena equipe | Proprietário, administrador, colaborador e leitor; permissões simples |
| Operação | Separação mais clara entre gestão, execução e consulta; prioriza auditoria |
| Personalizado | A pessoa define nome, papéis e permissões iniciais |

O preset apenas preenche valores iniciais. O proprietário pode ajustar a organização depois, respeitando os limites do plano e as permissões do servidor. O preset nunca concede permissões de plataforma.

## 2. Modelo de identidade e dados

### Situação encontrada

O schema atual tem `empresas` e `usuarios.empresa_id`. Cada usuário está diretamente ligado a uma única empresa; os campos `papel`, `prioridade` e `status_membro` também estão em `usuarios`. A sessão carrega um `empresaId` e o serviço de organização consulta essa associação direta.

Esse modelo atende a uma organização por usuário, mas não representa corretamente uma conta que participa de várias organizações e tem um papel diferente em cada uma.

### Evolução proposta, sem quebrar o legado

- Tratar a entidade hoje armazenada em `empresas` como a organização/tenant na camada de domínio. Não criar uma segunda tabela de organizações com os mesmos dados sem necessidade.
- Introduzir uma tabela associativa `organizacao_membros`: `id`, `organizacao_id`, `usuario_id`, `papel`, `prioridade`, `status`, `convidado_por`, `convidado_em`, `aceito_em`, `criado_em`. Criar unique constraint para (`organizacao_id`, `usuario_id`) e índices para as consultas de associação.
- Migrar os papéis para a associação. Papel é contextual à organização, não global à pessoa.
- Manter `usuarios.empresa_id` temporariamente como compatibilidade/associação legada enquanto visitas, pastas, comentários, PDFs, sessões e APIs forem migrados. Não remover nem reinterpretar essa coluna em uma única etapa.
- Fazer backfill de cada associação existente a partir de `usuarios.empresa_id` e dos campos atuais de papel/status/prioridade. A migração deve ser reversível e preservar o tenant dos registros existentes.
- Alterar autenticação e autorização para validar a associação ativa no servidor. A organização selecionada pelo cliente nunca é prova de acesso.
- Ao trocar de organização, validar membership ativo e atualizar o contexto de sessão com segurança. Todo acesso a documento continua verificando organização, usuário e permissão no servidor.
- Adicionar um identificador público aleatório para cada conta e um handle único opcional. Não expor UUID interno, e-mail ou IDs sequenciais.

### Identificadores públicos

Cada conta poderá ter:

- **Handle editável:** formato legível como `@ana.silva`; único, reservado contra colisões e alterável pelo titular segundo uma política de mudança/cooldown.
- **Código público estável:** código aleatório como `LR-7K4P-9MX2`, que resolve a conta mesmo que o handle mude.
- **ID interno:** UUID do banco, nunca usado como mecanismo público de descoberta ou autorização.

O handle/código público identifica um perfil, mas não autentica, não prova posse da conta e não concede acesso a uma organização ou laudo.

## 3. Telas e jornadas novas

### 3.1 Central de organizações — `/organizacoes`

Tela separada de Minha Conta. Mostrar organizações disponíveis, organização ativa, papel da pessoa em cada uma e estado de convites pendentes.

Ações:
- Abrir organização.
- Alternar organização ativa.
- Criar organização.
- Aceitar ou recusar convite pendente.
- Sair de uma organização, com confirmação e tratamento especial para o último proprietário.

Estado vazio: explicar a diferença entre conta e organização e apresentar duas ações distintas: **Criar organização** e **Entrar com convite/código**. Não misturar isso ao formulário de criação de conta.

### 3.2 Assistente de criação — `/organizacoes/nova`

Fluxo em etapas, com progresso e resumo persistente:

1. **Identidade:** nome da organização (obrigatório), identificador/slug sugerido, descrição opcional e categoria de atividade opcional.
2. **Preset de equipe:** Pessoal, Pequena equipe, Operação ou Personalizado. Mostrar o que o preset configura e deixar claro que pode ser editado depois.
3. **Acesso e papéis:** mostrar papel do criador (Proprietário), papéis iniciais disponíveis e política padrão de documentos. Não criar permissões implícitas ou papéis administrativos globais.
4. **Adicionar pessoas (opcional):** oferecer handle/código público, QR/link, código rápido e e-mail. Poder pular esta etapa.
5. **Revisão e criação:** resumo da organização e do preset. Criar no servidor e retornar à página da organização recém-criada.

O POST de criação deve ser idempotente para evitar organizações duplicadas por duplo clique/retry. O servidor cria a organização e o membership de proprietário na mesma transação. Se falhar, não deixar organização órfã sem proprietário.

### 3.3 Visão da organização — `/organizacao`

Cabeçalho com nome, avatar/logotipo, preset atual, seletor de organização, papel atual e ações permitidas. Abas recomendadas:

- Visão geral.
- Pessoas.
- Convites.
- Papéis e permissões.
- Preferências.

Separar claramente configurações pessoais, configurações da organização e administração global da plataforma.

### 3.4 Pessoas e convites — `/organizacao/pessoas` (rota canônica; `/organizacao/membros` será alias/redirect)

Substituir a ideia de uma lista com controles sem contexto por uma área de gestão:

- Busca e filtros por nome/handle, papel e estado.
- Separar membros ativos, convites pendentes, suspensos e solicitações de entrada.
- Mostrar avatar, nome de exibição, handle/código público, papel e estado.
- Exibir ações em menu de contexto funcional, explicado na seção 4.
- Botão principal **Adicionar pessoas** sempre visível para quem tem permissão.

### 3.5 Adicionar pessoas — `/organizacao/membros/adicionar`

Uma única tela com métodos separados em abas/cartões. Não exigir e-mail como única forma de encontrar pessoas.

**A. Buscar por @handle ou código público**
- Campo aceita `@handle` ou `LR-XXXX-XXXX`.
- Mostrar resultado mínimo: nome de exibição, avatar, handle/código e indicador de conta confirmada quando houver.
- Não revelar e-mail, organizações das quais participa, lista de membros ou documentos.
- O botão **Convidar para a organização** cria um convite pendente. Não adiciona silenciosamente a pessoa.
- Permitir copiar o identificador público do próprio perfil em Minha Conta.

**B. QR Code**
- QR de perfil: abre o perfil público mínimo pelo handle/código e permite ao gestor iniciar um convite. Escanear não adiciona ninguém.
- QR de convite da organização: contém o mesmo link/token de convite descrito abaixo. A tela de destino identifica a organização, quem convidou e o papel proposto.
- Distinguir visualmente QR de perfil de QR de entrada na organização para evitar confusão.

**C. Código rápido**
- Gerar um código legível e temporário para uma organização, por exemplo 10 caracteres Base32 sem caracteres ambíguos.
- Validade proposta: 10 minutos, uso único por padrão, revogável pelo gestor.
- A pessoa informa o código em **Entrar com código** e vê a prévia da organização antes de pedir entrada/aceitar.
- Limitar tentativas por IP, sessão e conta; após falhas, exigir novo código ou aguardar a janela de limite.
- Código rápido é um mecanismo de convite, nunca código de login ou recuperação de conta.

**D. Link de convite**
- A organização gera link compartilhável, com QR equivalente.
- A URL abre diretamente a tela de convite com a organização e as informações já carregadas pelo servidor.
- O link pode ser revogado, expirar e ter limite de usos. Padrão recomendado: convite nominal/uso único; links reutilizáveis devem ser opt-in, ter papel fixo de baixo privilégio e, por padrão, gerar uma solicitação que um gestor aprova.
- Ao abrir, mostrar organização, avatar, pessoa que convidou, papel solicitado, política aplicável e conta que receberá o convite.
- Se a pessoa ainda não estiver autenticada, preservar o destino durante o login e retornar à confirmação depois.
- Abrir o link ou visualizar a página nunca deve aceitar o convite automaticamente.

**E. E-mail**
- Manter como alternativa e fallback, especialmente para convidar alguém que ainda não tem conta.
- A interface deve deixar explícito se o destinatário já tem conta ou se precisará concluir cadastro/verificação, sem revelar a existência de um e-mail a terceiros.

### 3.6 Confirmar convite — `/convites/aceitar`

Antes de entrar, exibir uma confirmação clara: organização, quem convidou, papel proposto, data/validade e conta autenticada que será associada. Permitir aceitar ou recusar. Se a conta logada não for a conta esperada num convite nominal, explicar e permitir trocar de conta sem consumir o convite.

Após aceitar, mostrar sucesso, mudar o contexto para a organização e abrir sua visão geral. Se a pessoa não puder entrar (convite expirado, revogado, usado ou limite atingido), explicar como pedir um novo convite.

## 4. Menus de três pontos e ações de membro

Qualquer botão de três pontos precisa abrir um menu real. Se não houver ação disponível, remover o botão em vez de deixar uma affordance morta.

### Membro ativo

Ações conforme permissão:
- Ver perfil mínimo.
- Copiar `@handle`.
- Copiar código público.
- Copiar link do perfil.
- Alterar papel.
- Alterar prioridade.
- Suspender acesso / reativar.
- Remover da organização.
- Transferir propriedade, somente para o proprietário e com fluxo próprio de confirmação.

Remover da organização não exclui a conta. Suspender bloqueia acesso àquela organização, não à identidade inteira. Impedir remoção/suspensão/rebaixamento do último proprietário ativo.

### Convite pendente

- Copiar link.
- Mostrar QR/código vigente.
- Reenviar convite quando houver canal de entrega.
- Gerar novo código/link.
- Revogar convite.
- Ver validade, uso e estado.

### Solicitação de entrada

- Ver perfil mínimo.
- Aprovar com papel explícito.
- Recusar.
- Bloquear novas solicitações dessa conta quando permitido pela política.

### Comportamento do componente

- `aria-haspopup="menu"`, `aria-expanded`, foco visível, navegação por teclado, Escape para fechar e retorno de foco ao botão.
- Fechar ao selecionar ação, clicar fora ou navegar.
- No mobile, usar menu/popover com alvo de toque confortável e sem sair da viewport.
- Mostrar confirmação para ações destrutivas e feedback de sucesso somente após resposta do servidor.
- Não renderizar ação que o ator não pode executar; não confiar em esconder a opção no cliente como autorização.

## 5. Segurança dos mecanismos de descoberta e convite

### Handle e código público

- Identificadores aleatórios, não sequenciais e sem informação pessoal obrigatória.
- Busca limitada e monitorada; permitir ao usuário controlar se pode ser encontrado por handle.
- Respostas de busca não devem confirmar e-mails nem expor associação a organizações.
- Rate limit e proteção contra enumeração; oferecer busca exata como fluxo principal.
- Bloqueio de usuário e controles de privacidade para evitar convites abusivos.

### Links e QR de convite

- Gerar token opaco com CSPRNG (preferencialmente pelo menos 256 bits para links).
- Persistir somente hash do token no banco; nunca guardar token em texto puro.
- Associar token a organização, convite, papel permitido, autor, validade, limite de usos e revogação.
- GET de prévia não consome convite. Aceitação ocorre em POST autenticado, com transação/consumo atômico e idempotência.
- Não colocar e-mail, nome completo, papel editável, UUID, dados pessoais ou IDs internos como fonte de autoridade na query string.
- Proteger páginas de convite contra indexação e vazamento por Referer/logs; não enviar o token a analytics ou terceiros.
- Exibir contexto de confiança antes de aceitar: organização, pessoa que convidou e papel.
- QR usa o mesmo fluxo de link. QR não é um mecanismo adicional de autorização.

### Códigos rápidos

- Código aleatório de alta entropia para digitação manual, validade curta e uso limitado/único.
- Guardar hash do código; invalidar após consumo, expiração ou revogação.
- Aplicar limites por IP, sessão, conta e convite; monitorar tentativas e abuso.
- Não usar códigos de 6 dígitos permanentes nem reaproveitar código de convite como MFA.

### Papéis

- O convite nunca pode conceder papel acima do permitido pelo criador.
- Criador de convite precisa ter permissão para convidar e atribuir o papel pedido.
- Convites de link reutilizável devem usar papel fixo de baixo privilégio e aprovação por gestor por padrão.
- Cada leitura/download/edição de laudo valida membership e grant do recurso no servidor. Pertencer à organização não significa automaticamente acessar todos os laudos privados.

## 6. Contratos de API propostos

Os caminhos abaixo são uma proposta de contrato, não endpoints já existentes. Manter a convenção atual de `/api/v1`, validação Zod no servidor, resposta de erro consistente, paginação e autorização por organização.

| Método | Endpoint | Finalidade |
|---|---|---|
| GET | `/api/v1/organizacoes` | Listar organizações em que a conta participa |
| POST | `/api/v1/organizacoes` | Criar organização e membership de proprietário em transação |
| GET | `/api/v1/organizacoes/:id` | Obter resumo autorizado |
| PATCH | `/api/v1/organizacoes/:id` | Atualizar nome, slug e preferências permitidas |
| GET | `/api/v1/organizacoes/:id/membros` | Listar membros autorizados e paginados |
| PATCH | `/api/v1/organizacoes/:id/membros/:membershipId` | Alterar papel/prioridade/estado |
| DELETE | `/api/v1/organizacoes/:id/membros/:membershipId` | Remover associação, sem apagar conta |
| GET | `/api/v1/usuarios/lookup` | Resolver handle/código público com retorno mínimo |
| POST | `/api/v1/organizacoes/:id/convites` | Criar convite nominal, link ou código |
| GET | `/api/v1/convites/:token/preview` | Prévia não consumidora do convite |
| POST | `/api/v1/convites/:token/aceitar` | Aceitar convite autenticado |
| POST | `/api/v1/convites/:token/recusar` | Recusar convite |
| DELETE | `/api/v1/organizacoes/:id/convites/:inviteId` | Revogar convite |
| POST | `/api/v1/organizacoes/:id/solicitacoes` | Pedir entrada por código/link |
| POST | `/api/v1/organizacoes/:id/solicitacoes/:requestId/aprovar` | Aprovar solicitação com papel explícito |
| POST | `/api/v1/organizacoes/:id/solicitacoes/:requestId/recusar` | Recusar solicitação |

Respostas relevantes: 401 sessão ausente, 403 sem papel/permissão, 404 recurso não encontrado ou não visível, 409 convite já consumido/conflito, 410 expirado/revogado (sem revelar dados sensíveis), 422 entrada inválida e 429 limite de tentativas.

A API legada `/api/v1/organizacao/membros` deve continuar compatível durante a migração, mas evoluir para consultar membership e organização ativa no servidor.

## 7. Critérios de aceite

- [ ] Criar organização é independente de cadastrar usuário.
- [ ] Conta pode participar de mais de uma organização.
- [ ] Papel/prioridade/status pertencem à associação conta-organização.
- [ ] Backfill preserva a empresa/tenant atual de cada usuário e documento.
- [ ] Central e seletor de organizações mostram apenas associações autorizadas.
- [ ] Assistente de criação tem validação, estados de loading/erro/sucesso e proteção contra duplo submit.
- [ ] Adicionar pessoas oferece handle/código, QR/link, código rápido e e-mail.
- [ ] Link/QR abre a tela correta com dados obtidos do servidor, sem aceitar automaticamente.
- [ ] Códigos expiram, são revogáveis e têm limite de tentativas.
- [ ] Menus de três pontos abrem, fecham, funcionam por teclado e não exibem ações inertes.
- [ ] Cada ação do menu tem API correspondente, autorização server-side e confirmação quando necessário.
- [ ] Remover membro não exclui a conta; suspender é restrito à organização.
- [ ] Último proprietário não pode ser removido, suspenso ou rebaixado.
- [ ] Testes negativos cobrem enumeração, cross-tenant, token reutilizado, convite expirado/revogado, código brute force, convite acima do papel do criador e troca de organização sem membership.
- [ ] QA visual desktop/mobile, teclado, leitores de tela, tema claro/escuro e estados vazios/loading/erro.

## 8. Sequência de implementação recomendada

1. Revisar e fechar a nomenclatura conta/organização/membership e regras dos presets.
2. Evoluir o schema com tabela de membership, backfill e testes de compatibilidade.
3. Implementar organização ativa e seletor com validação server-side.
4. Construir central e assistente de criação de organização.
5. Construir gestão de pessoas, menu de ações e convites pendentes.
6. Implementar lookup por handle/código público com controles de privacidade.
7. Implementar convite por link/QR e código rápido, com prévia e aceite.
8. Implementar aprovação de solicitações, auditoria, expiração e revogação.
9. Conectar compartilhamento de laudos a grants por recurso, sem confundir membership com acesso automático.
10. Validar migrações, isolamento entre tenants e QA antes de habilitar qualquer ação em produção.

## 9. Fontes de segurança e decisões

- OWASP Authentication Cheat Sheet: recomenda IDs aleatórios, não previsíveis/sequenciais, e permite usernames diferentes de e-mail: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- OWASP Forgot Password Cheat Sheet: tokens/códigos devem usar gerador criptograficamente seguro; considerar uso único, expiração e controles contra abuso: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
- RFC 10027, Best Current Practice for Security of Cross-Device Flows (2026): códigos de usuário/QR curtos devem ser temporários e de uso único/limitado; QR não elimina risco de phishing: https://www.rfc-editor.org/rfc/rfc10027.html
- OWASP Bot Management and Anti-Automation: aplicar limites em múltiplas dimensões, incluindo IP e identidade, e monitorar abuso: https://cheatsheetseries.owasp.org/cheatsheets/Bot_Management_and_Anti-Automation_Cheat_Sheet.html

**Decisão recomendada:** usar handle/código público para encontrar um perfil; usar convite específico da organização para conceder a possibilidade de entrar; usar link/QR/código rápido apenas como transportes seguros desse convite. Não transformar um @ID, QR ou código de descoberta em credencial de acesso.


## 10. Fechamento de arquitetura, papéis e compatibilidade

A revisão crítica do estado atual está em [docs/PR40-AUDITORIA-CRITICA-PLANO-E-BLOQUEADORES.md](./PR40-AUDITORIA-CRITICA-PLANO-E-BLOQUEADORES.md). Os pontos abaixo complementam este documento e corrigem algumas ambiguidades que poderiam levar a uma implementação insegura.

### 10.1 A estrutura atual ainda não suporta várias organizações por conta

Na branch auditada, \`usuarios\` possui um único \`empresa_id\`, a sessão também guarda uma empresa e os papéis ficam diretamente no usuário. A tabela de membership proposta aqui ainda precisa ser criada.

Modelo de destino:
- Usuário representa a identidade individual.
- Organização representa o espaço de trabalho.
- Membership associa usuário e organização e guarda papel, status e datas.
- Uma conta pode ter zero, uma ou várias associações, conforme a regra de produto aprovada.
- A organização ativa é contexto de sessão validado no servidor, nunca um valor aceito cegamente do navegador.

Manter o identificador físico legado \`empresas\` no primeiro passo é aceitável para reduzir risco; o domínio e a interface podem chamar a entidade de organização. Não fazer renomeação global de tabela junto com a migração de autorização.

### 10.2 Corrigir o vocabulário dos papéis antes de criar convites

A lista de papéis suportada pelo serviço atual é \`proprietario\`, \`admin\`, \`colaborador\` e \`leitor\`, mas schema/migration usam \`membro\` como default. Esse valor deve ser migrado explicitamente e o default deve coincidir com o vocabulário oficial.

Regras mínimas:
- Proprietário: controle máximo da organização e único papel que pode iniciar transferência de propriedade.
- Admin: administra pessoas e configurações permitidas, mas não pode se promover ou promover alguém a proprietário.
- Colaborador: cria e edita documentos dentro de suas próprias atribuições e grants.
- Leitor: consulta somente os documentos e campos aos quais recebeu acesso.
- Platform admin: papel separado da plataforma; nunca é consequência de ser proprietário/admin de uma organização.

Papéis são agrupamentos de capacidades. A implementação deve verificar capacidades específicas no servidor, não espalhar comparações com strings de papel por cada tela/API.

### 10.3 Membership não significa acesso a todos os laudos

Definir, antes do primeiro convite, uma regra default-deny para documentos:
- Pasta pessoal: proprietário por padrão.
- Pasta de equipe: papéis/capacidades definidos pela política da organização.
- Documento compartilhado: grant explícito para usuário ou grupo, com ações e validade.
- Responsável, revisor e aprovador: atribuições de workflow, sem concessão automática de acesso além do necessário.
- Comentário, preview, exportação, download e notificação revalidam acesso no servidor.

Não anunciar “todos da equipe veem os laudos” a menos que essa política seja uma decisão explícita, informada e testada. O isolamento por tenant protege uma organização de outra; não resolve a privacidade entre colegas da mesma organização.

### 10.4 Transferência de propriedade é uma operação especial

- Somente o proprietário atual pode iniciar a transferência.
- Exigir reautenticação/step-up, escolha explícita do novo proprietário e confirmação do destinatário.
- Registrar evento de auditoria com ator, alvo e organização.
- A troca deve ser atômica e protegida contra duas operações simultâneas.
- Um admin não pode atribuir a si ou a terceiros o papel de proprietário.
- O último proprietário ativo não pode ser suspenso, removido ou rebaixado.
- Definir processo assistido de recuperação em caso de conta perdida/inacessível. Não contornar a regra com edição manual sem evidência e trilha de auditoria.

### 10.5 Convites precisam de máquina de estados e vínculo de identidade

Estados canônicos: \`pendente\`, \`aceito\`, \`recusado\`, \`expirado\`, \`revogado\`.

- \`preview\` é leitura e não consome o convite.
- \`aceitar\` exige autenticação e confirmação humana.
- Convite nominal deve validar que a conta autenticada corresponde ao destinatário ou passar por um fluxo verificado de mudança de destinatário.
- Link compartilhável deve usar papel de baixo privilégio, validade curta, limite de usos e aprovação quando aplicável.
- Revogação e aceite simultâneos precisam de operação atômica; apenas um resultado pode vencer.
- Reenvio deve rotacionar o segredo quando apropriado e invalidar o anterior.
- Código de perfil/handle serve para encontrar a pessoa, não para conceder acesso.
- QR é só transporte do convite; ele precisa abrir uma prévia contextual com organização, convidador, papel e validade.

### 10.6 Compatibilidade de rotas

- Rota visual canônica: \`/organizacao/pessoas\`, com o rótulo “Pessoas”.
- \`/organizacao/membros\` fica como alias/redirect temporário.
- API legada \`/api/v1/organizacao/membros\` não é automaticamente renomeada junto com a rota visual.
- \`/conta/equipe\` continua como redirect legado para a área da organização.
- Todas as rotas precisam validar membership/contexto e capacidade no servidor; o redirect não é uma barreira de segurança.

### 10.7 Critérios adicionais de aceite

- [ ] Membro suspenso perde acesso mesmo com sessão anteriormente válida.
- [ ] Um membro não consegue ler ou manipular pastas pessoais de outro membro.
- [ ] Acesso a laudo é decidido por proprietário, política de equipe ou grant explícito.
- [ ] Valor default de papel no banco está dentro do conjunto canônico.
- [ ] Admin não consegue promover proprietário nem transferir propriedade.
- [ ] Duas alterações concorrentes não deixam a organização sem proprietário.
- [ ] Endpoint de perfil pessoal não altera nome/configuração da organização.
- [ ] GET de pessoas retorna somente campos autorizados para o papel.
- [ ] Duplo aceite, revogação concorrente e reenvio de convite têm resultado consistente/idempotente.
- [ ] Troca de organização valida o contexto no servidor e não preserva estado privado do tenant anterior.


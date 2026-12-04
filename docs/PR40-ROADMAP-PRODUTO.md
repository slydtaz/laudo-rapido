# Roadmap de produto e correções do Laudo Rápido

> Estado: entrega parcial e planejamento. A branch já contém implementação real de autenticação, pastas, comentários e gestão básica de membros (migrations, serviços e APIs). Outras áreas, como modelos dinâmicos, anexos genéricos, leitor completo, convites, compartilhamento, MFA e exclusão, ainda têm partes demonstrativas ou operações desabilitadas. Não presumir que uma API existente já tenha autorização suficiente: os bloqueadores P0 da auditoria precisam ser corrigidos antes de liberar colaboração.

## 1. Diagnóstico confirmado no código atual

- A aplicação ainda organiza o registro principal como `visitas`, `modelos_visita`, fotos e assinaturas. Ainda não existe um agregado completo de laudo, com anexos genéricos, versões, histórico e compartilhamento.
- A página `/conta` edita nome/empresa e senha, mostra e-mail, provedor, verificação e data de criação. Ela não contém editor de planos.
- O editor que parece permitir alterar planos está em `/configuracoes`, dentro de `EditorConteudo`. Edita apenas textos públicos de nome, dica e itens dos planos. O preço é reconstruído pelo catálogo e não deve ser editável ali.
- A API `/api/v1/configuracao` exige a sessão autorizada atual, mas não tem uma autorização de papel administrativo separada. O gate atual usa `EMAIL_PERMITIDO`. Isso é um controle de allowlist para a fase restrita, não um modelo de autorização multiusuário para o produto aberto.
- O schema de usuário ainda não tem papéis, assinatura individual, segredos de 2FA ou códigos de recuperação.
- A página de login tem rota de registro disponível no projeto, mas precisa deixar a criação de conta claramente visível no próprio fluxo de entrada.

## 2. Princípios de produto

1. Um laudo precisa nascer de um modelo/versionamento explícito, não de um formulário genérico que tenta servir todo tipo de documento.
2. A interface pode demonstrar fluxos, mas nenhum estado de segurança, compartilhamento, cobrança ou exclusão pode ser simulado no cliente.
3. Toda leitura, alteração, anexo e compartilhamento deve conferir usuário, empresa/tenant e permissão no servidor.
4. A experiência deve funcionar em celular pequeno, desktop, teclado, leitor de tela, conexão lenta e uso offline parcial.
5. Manter compatibilidade com registros de visita existentes. Não renomear tabelas antigas em massa sem plano de migração e rollback.

## 3. P0: qualidade visual, navegação e acesso

### 3.1 Movimento e componentes comuns
- Manter os botões primários com preenchimento estável e hover discreto enquanto o efeito final é avaliado; evitar animações de contorno dependentes de Motion Path ou de dimensões fixas.
- Corrigir o stacking do gradiente ambiente para que seja visível entre o fundo e o conteúdo, sem cobrir interação.
- Aplicar hierarquia tipográfica responsiva: títulos, subtítulos, texto auxiliar, metadados e rótulos precisam ter escala e contraste previsíveis. Evitar texto de leitura abaixo de 12px em mobile.
- Garantir áreas de toque de pelo menos 44px, preferencialmente 48px em controles principais; remover transformações de escala que prejudiquem a sensação da hitbox no toque.
- Criar um componente de abas compartilhado para documentos e páginas comuns, com um único indicador/pílula que desliza até a aba ativa. Remover linhas residuais do botão anterior. Suportar teclado (setas, Home/End), foco visível, rolagem horizontal e URL/estado sincronizados.
- Aplicar animações de entrada no scroll com fallback, execução única quando apropriado e respeito à preferência FX do site. Não esconder conteúdo até o JavaScript rodar. Evitar blur pesado, parallax excessivo e animação que provoque layout shift.
- Rever o carregamento para evitar saltos de layout, reservar alturas dos elementos e manter os skeletons com dimensões próximas do conteúdo real.

### 3.2 QA visual obrigatório
Validar screenshots e interação nos viewports 320, 360, 390, 430, 768, 1024 e 1440px, temas claro/escuro e cinco idiomas. Cobrir navegação, formulários, tabs, menus, cards, alertas, foco, hover, toque, estados vazio/erro/loading e movimento reduzido. Verificar FPS em Android de entrada e desktop Windows; não aceitar animações se a sensação de travamento persistir.

### 3.3 Login e registro
- Adicionar CTA "Criar conta" visível na página de login e link recíproco para entrar na página de registro.
- Não presumir que adicionar o botão significa abrir cadastro público: primeiro definir onboarding, confirmação de e-mail, criação de empresa/workspace e política de acesso.
- Adicionar estados claros para e-mail não verificado, convite expirado, limite de tentativas e conta bloqueada.

## 4. P0: separar a conta comum da administração

### Minha Conta (`/conta`)
- Manter perfil, e-mail, empresa/workspace, credencial e provedor.
- Adicionar visão somente leitura do plano atual, estado da assinatura, limites, uso, renovação e botão de gerenciar plano quando billing existir.
- Criar grupos claros: Perfil, Segurança, Plano e dados, Dispositivos e privacidade.
- Não oferecer edição dos preços nem de textos globais do site ao usuário comum.

### Administração (`/admin`)
- Mover o `EditorConteudo` global para uma área administrativa separada, começando por `/admin/conteudo`.
- Proteger rotas de administração e API com papel/escopo verificado no servidor, por exemplo `platform_admin`. Não confiar em botão oculto, claim do cliente, localStorage ou campo enviado pelo browser.
- Auditar quem mudou texto, catálogo, limite e configuração, com diff, horário e possibilidade de rollback.
- Manter preços/IDs/limites em catálogo de domínio controlado; edição de copy não pode alterar capacidade ou preço.
- Restringir administração de uma organização (`workspace_admin`) àquela organização, sem confundir com administrador da plataforma.

## 5. Núcleo de laudos e modelos

### 5.1 Modelos de laudo
Criar uma área de modelos com editor de formulário por seções, campos e regras. Tipos iniciais: texto curto/longo, número, data/hora, seleção, múltipla seleção, booleano, endereço, pessoa/identificação, anexo e assinatura. Cada campo terá identificador estável, rótulo, descrição, obrigatório, validação, ordem e condição de exibição. Publicar uma nova versão sem modificar retroativamente laudos existentes.

### 5.2 Criação de laudo
- Criar `/laudos/novo` como fluxo guiado: escolher modelo, preencher seções, anexar documentos, revisar e salvar como rascunho/final.
- Substituir o formulário rígido por campos definidos pelo modelo selecionado.
- Permitir extensões de edição: adicionar seções e campos complementares, reordenar, duplicar e ocultar blocos, com trilha de alterações e limites por plano.
- A seleção de modelo determina o tipo de documento, linguagem, campos e validações. Não tratar um tipo sensível como apenas mais um título em uma lista.

### 5.3 Modelos sensíveis, incluindo óbito
- Incluir um modelo administrativo de registro de ocorrência relacionada a óbito somente após revisão jurídica e de especialistas do domínio.
- O produto pode organizar fatos informados e anexos, mas não pode se apresentar como emissor de certidão de óbito, laudo médico, laudo necroscópico, declaração médica ou documento pericial oficial.
- Exigir identificação do responsável e do papel profissional quando juridicamente aplicável; não inventar diagnóstico, causa da morte, hora oficial, assinatura, registro de conselho ou autoridade.
- Campos sensíveis devem ter restrições de acesso, rastreabilidade, retenção e justificativa de tratamento.

## 6. Anexos e arquivos

- Evoluir do vínculo exclusivo com fotos para anexos tipados associados ao laudo: PDF, JPEG, PNG e WebP inicialmente; DOCX/XLSX/CSV e outros formatos somente depois de validar conversão/preview e segurança.
- Validar extensão, MIME declarado e assinatura real do arquivo; definir limites de tamanho, quantidade e quota por plano.
- Armazenar em bucket privado, nomes aleatórios, URLs assinadas curtas, escopo por tenant e autorização em cada download.
- Nunca executar arquivos enviados. Planejar antivírus/sandbox, remoção de metadados quando apropriado, proteção contra polyglots e bloqueio de formatos executáveis.
- PDF deve ter preview seguro, páginas, tamanho e download; não incorporar HTML/JS de documentos no DOM.

## 7. Leitura, exportação e entrega

### Leitura (`/laudos/[id]`)
- Tela somente leitura com resumo, status, responsável, modelo/versão, linha do tempo, seções e anexos.
- Preview de PDF/imagem, download autorizado, impressão e indicadores de documento atualizado/compartilhado.
- Autorização por proprietário, equipe e grants explícitos; não confiar na presença do ID ou token na URL.

### Exportação para dispositivo
Criar um modal em etapas, não um formulário enorme:
1. Formato: PDF primeiro; outros formatos somente quando implementados com bibliotecas e exportação confiável.
2. Escopo: laudo inteiro ou seções selecionadas.
3. Anexos: incorporar imagens/PDFs quando suportado ou gerar pacote ZIP; oferecer versão compacta.
4. Apresentação: tamanho/orientação de página, cabeçalho/rodapé, paginação e marca d'água opcional.
5. Privacidade: ocultar campos marcados como sensíveis, confirmar destinatário/propósito quando necessário, revisar metadados.
6. Preview final e salvar/compartilhar.
- Exportações devem registrar versão do laudo e opções usadas para permitir reprodução.

## 8. Compartilhamento entre usuários

- Criar `/laudos/[id]/compartilhar`, lista "Compartilhados comigo" e painel de permissões.
- Compartilhar preferencialmente com conta existente por e-mail/convite. Escopos mínimos: leitura, download e colaboração, conforme política.
- Links externos, caso necessários, devem ser opt-in, aleatórios de alta entropia, armazenados como hash, com expiração, revogação, limite de uso e escopo.
- Adicionar eventos de auditoria para criar, visualizar, baixar, alterar permissão e revogar compartilhamento.
- Nunca expor dados de laudos em busca global ou previews públicas.

## 9. Segurança de conta e verificação em duas etapas

**Terminologia:** OAuth é um protocolo de autorização/federação, não é por si só um código de segundo fator. Para autenticador, usar TOTP (código temporário do Authenticator). Oferecer e-mail como segundo método/fallback mediante prova de posse do e-mail.

### Métodos
- TOTP por aplicativo autenticador: gerar segredo no servidor, mostrar QR/URI `otpauth://` uma única vez durante configuração, confirmar um primeiro código e guardar o segredo criptografado em repouso.
- Código por e-mail: curto prazo, uso único, hash persistido, limite por usuário/IP, resposta neutra contra enumeração e proteção contra reenvio excessivo.
- Códigos de recuperação: geração única, hash em banco, uso único, invalidar os anteriores ao regenerar.
- Prevenir replay TOTP, brute force, troca de fator sem step-up, CSRF, vazamento em logs e fixação/roubo de sessão.
- Fazer MFA parte do login após senha/OAuth e antes de criar sessão autenticada completa. Revogar sessões ao trocar fatores e permitir encerrar todos os dispositivos.
- Considerar passkeys/WebAuthn como evolução, não substituir TOTP/e-mail por OAuth.

### Páginas
- `/conta/seguranca`: status de MFA, métodos, dispositivos, sessões, histórico e recuperação.
- `/conta/seguranca/autenticador`: setup, QR, confirmação TOTP e remoção com step-up.
- `/conta/seguranca/email`: habilitar/verificar e-mail e fluxo de código.
- `/login/verificar`: etapa de desafio após o primeiro fator.
- `/conta/seguranca/recuperacao`: códigos e recuperação assistida.

## 10. Exclusão de conta e direitos sobre dados

Criar `/conta/excluir` dentro da navegação de Minha Conta, com:
- aviso do que será perdido e de quais registros precisam de retenção legal;
- exportação antes da exclusão;
- reautenticação e MFA;
- confirmação digitando uma frase definida pela interface;
- janela de cancelamento e notificação por e-mail;
- revogação de sessões e convites;
- fluxo específico para proprietários de workspace com outros membros/dados compartilhados;
- exclusão/anônimização seletiva e política documentada de retenção.
Nunca apagar em cascata registros de uma empresa inteira sem confirmar propriedade, membros e obrigações de retenção.

## 11. Mais configurações úteis

Organizar por categorias e só mostrar controles com comportamento implementado:
- Preferências: idioma, tema, tamanho de texto, FX, densidade, data/hora e fuso.
- Laudos: modelo padrão, numeração, rascunho automático, padrão de exportação, assinatura e campos favoritos.
- Notificações: compartilhamentos, atualizações, expiração de convites, atividade e alertas por e-mail.
- Offline e sincronização: sincronização automática, uso de dados, conflitos, fila pendente e última cópia local.
- Privacidade: sessões/dispositivos, exportar dados, histórico de acesso e permissões.
- Acessibilidade: contraste, movimento, escala de texto, foco e leitor de tela.
- Workspace: membros, funções e convites, somente para administradores da organização.

## 12. Dados e migrações sugeridas

Adicionar por migrações versionadas e reversíveis, depois de fechar o modelo:
- `modelos_laudo` e `versoes_modelo_laudo`
- `laudos` com empresa, autor, modelo/versão, status, dados e timestamps.
- `anexos_laudo` com MIME verificado, storage key, hash, tamanho e metadados.
- `compartilhamentos_laudo` e `convites_compartilhamento`
- `eventos_laudo` / audit log imutável
- `papeis_usuario` ou memberships de workspace e permissões explícitas
- `fatores_mfa`, `desafios_mfa`, `codigos_recuperacao`
- `sessoes_dispositivos`
- `assinaturas` de produto/planos separadas de assinaturas manuscritas do documento.

Manter `visitas` e `modelos_visita` como legado/entrada de captura até mapear dados e regras. Não reutilizar a tabela `assinaturas` atual para cobrança, pois ela representa assinatura vinculada a uma visita.

## 13. Critérios de aceite transversais

- Toda API faz autenticação, autorização por tenant/papel, validação Zod no servidor, rate limit conforme risco e resposta sem dados sensíveis.
- Nenhuma opção visual sugere sucesso antes de confirmação do servidor.
- Operações destrutivas têm confirmação, idempotência e logs.
- Arquivos sempre privados por padrão, com MIME real verificado e links curtos.
- Testes de unidade, integração, isolamento entre tenants, autorização negativa, expiração/revogação e migrações.
- E2E para login/MFA, criar/ler/exportar/compartilhar/revogar/excluir laudo.
- Testes de regressão visual e toque em viewports mobile e desktop.
- Build, lint, testes e preview READY no SHA final; screenshots visuais revisadas antes de marcar a PR como pronta.

## 14. Ordem sugerida de execução

1. Fechar P0 visual, navegação, login/registro e QA real.
2. Separar conta comum e administração; introduzir RBAC server-side e auditoria.
3. Fechar modelo de dados de laudos/modelos e migrações reversíveis.
4. Implementar criação dinâmica, anexos e leitura.
5. Implementar exportação e histórico de versões.
6. Implementar compartilhamento com escopos e revogação.
7. Implementar MFA, sessões e recuperação.
8. Implementar exclusão/exportação de conta e workspace.
9. Adicionar cobrança/assinaturas reais apenas após catálogo, limites e provedor estarem definidos.
10. Só então liberar abertura pública, revisão jurídica/privacidade e lançamento.

## 15. Dependências e decisões ainda necessárias

- Definir quais categorias de laudos serão aceitas na primeira versão e quem pode assiná-las.
- Definir formatos de exportação além de PDF e quotas de anexos por plano.
- Definir provedor transacional de e-mail para OTP e notificações.
- Definir provedor de cobrança e política de upgrade/downgrade/cancelamento.
- Definir papéis de plataforma e workspace, com fluxo de suporte e recuperação.
- Definir retenção, eliminação e tratamento de dados sensíveis com revisão jurídica aplicável.


## 16. Estado da implementação na branch e limites reais

Esta seção registra o que foi observado no código remoto da branch durante a revisão. Ela substitui descrições antigas de efeitos e páginas que já não correspondem ao HEAD.

### Fundo e movimento
- O componente atual é `src/components/AmbientEffects.tsx`: canvas procedural com quatro cores (violeta, azul, ciano e roxo), posição e escala alteradas por ruído suave.
- O loop limita o desenho a aproximadamente 30 FPS; o pixel ratio é limitado (até 1,15 em telas abaixo de 760px e 1,4 nas demais).
- A animação pausa quando a aba fica oculta e respeita a preferência interna de movimento reduzido e `prefers-reduced-motion`.
- O CSS de `src/app/globals.css` controla camadas, opacidade por tema e preferência de intensidade do gradiente.
- O Scroll Reveal atual usa IntersectionObserver, MutationObserver e classe `lr-reveal`. Validar páginas dinâmicas, mudanças de rota, conteúdo que carrega depois, fallback sem IntersectionObserver e movimento reduzido.
- Não orientar o agente a reinstalar Gradient Mesh da NudaUI, nem a reconstruir o canvas como blobs CSS: isso não representa a implementação atual.

### Botões e identidade visual
- O CSS atual define **Neon Border + Glow Pulse** para botões primários por meio de propriedades e animações CSS.
- Os efeitos antigos Shine e Pushable não são o estado de referência desta branch e não devem ser descritos como os efeitos atuais.
- Manter foco visível, estado disabled sem animação, contraste e redução de movimento. Medir o efeito em botões curtos, largos, compactos, ícones e mobile para evitar que o glow prejudique leitura ou recorte.
- A paleta atual é violeta principal com ciano/azul como acentos; não reintroduzir amarelo/âmbar sem decisão de marca.

### Áreas e código existentes no HEAD auditado
- Pastas: migration 0006 e serviços/API de criação, listagem, movimentação e exclusão já existem. O fato de existir CRUD não comprova isolamento por proprietário/escopo pessoal; ver os bloqueadores P0 da auditoria.
- Comentários: migration 0007 e API/painel por visita existem; revisar autorização por recurso e exposição de dados.
- Organização: migration 0008, listagem de membros, alteração de papel/prioridade/status e proteção básica do último proprietário existem. Convites, aceite, remoção segura, transferência e membership multi-organização continuam incompletos.
- Segurança de conta: há páginas visuais para autenticador, e-mail, dispositivos e recuperação; a existência das telas não prova TOTP, MFA, revogação de sessão ou recuperação segura.
- Exclusão de conta: as telas de revisão/confirmar são protótipos; não há exclusão/anonimização real comprovada por essa interface.
- Modelos, laudos, anexos e compartilhamento: várias páginas usam dados demonstrativos e operações desabilitadas; não tratar essas listas como dados de produção nem habilitar ações sem API e testes próprios.
- Autenticação atual mantém o gate restrito por allowlist. Isso não substitui RBAC por organização e documento.

### Limites e QA
- O estado visual deve ser verificado no navegador autenticado, em viewport desktop e mobile, claro/escuro, toque, teclado e movimento reduzido.
- Testes estáticos e build não substituem screenshots nem teste de fluxo ponta a ponta.
- Resultados de CI/build mencionados em descrições antigas da PR pertencem aos SHAs registrados nelas; não reutilizá-los como prova do HEAD atual.
- O efeito visual nunca deve mascarar ausência de dados ou de API. Dados fictícios devem ter aviso explícito e não aparecer como se fossem resultados reais.

## 17. Estado atual de autenticação, organização e fluxos de laudos

### Autenticação
- Login mantém a API existente de senha e o fluxo OAuth do Google, com estado de envio, prevenção de submits duplicados e controle de visibilidade da senha.
- Cadastro continua restrito por convite/allowlist no estágio atual. A criação de conta ainda cria uma empresa automaticamente, inclusive com o nome “Minha empresa” no fluxo Google; isso precisa ser reconciliado com a decisão futura de separar conta e organização.
- Recuperação, redefinição e verificação de e-mail usam endpoints existentes. Links e mensagens de demonstração não podem ser usados em produção.
- As animações de autenticação devem respeitar `prefers-reduced-motion` e a preferência interna.

### Organização e equipe: o que já existe
- A rota real é `/organizacao`; a página consulta `/api/v1/organizacao/membros`.
- A listagem, atualização de papel, prioridade e status estão conectadas à API e persistem alterações na base atual.
- `/conta/equipe` redireciona para `/organizacao`; não é uma segunda tela de equipe.
- O botão de convite permanece desabilitado. Aceite/recusa, remoção segura, descoberta pública, transferência de propriedade e seletor multi-organização ainda não formam um fluxo completo.
- A implementação atual não deve ser considerada pronta para multiusuário geral: veja os bloqueadores P0 sobre suspensão, privacidade por proprietário, papel padrão, promoção de proprietário e membership.

### Páginas demonstrativas e limites
- `/compartilhados`: listas de recebidos/enviados usam dados demonstrativos.
- `/laudos/[id]/compartilhar`: seleção local de destinatários, permissões e expiração; envio real permanece desabilitado.
- `/modelos` e `/modelos/novo`: biblioteca e construtor de campos locais; persistência e versionamento/publicação não estão implementados.
- `/laudos/anexos`: seleção local de arquivos; não é upload.
- Listagem e leitor de laudos mostram exemplos fictícios. O domínio legado de visitas tem persistência própria, mas não equivale a um sistema completo de laudos versionados.
- Segurança e exclusão têm páginas de interface, mas telas de autenticador, dispositivos, recuperação, exportação e confirmação não provam que MFA, revogação de sessões ou exclusão real existam.

### Regra de habilitação
Nenhum controle deve ser liberado apenas porque a tela existe ou um endpoint responde. Cada ação precisa de uma política de autorização server-side, validação, auditoria quando relevante e testes negativos correspondentes. Para a lista completa de bloqueadores e evidências, consultar [docs/PR40-AUDITORIA-CRITICA-PLANO-E-BLOQUEADORES.md](./PR40-AUDITORIA-CRITICA-PLANO-E-BLOQUEADORES.md).

## 18. Organizações, equipe e descoberta de usuários

A evolução de organizações e convites foi detalhada em [docs/PR40-ORGANIZACOES-EQUIPES-CONVITES.md](./PR40-ORGANIZACOES-EQUIPES-CONVITES.md). Esse documento adiciona:

- Separação entre conta individual, organização/tenant e associação de membro.
- Criação de organização independente do cadastro de usuário e presets de equipe.
- Fluxos de adicionar membros por @handle/código público, QR, link, código rápido e e-mail.
- Convites com prévia, aceite explícito, expiração, revogação e limites de uso.
- Contratos de API, estratégia de migração do vínculo atual `usuarios.empresa_id` e critérios para isolamento multi-tenant.
- Especificação para tornar todos os menus de três pontos funcionais ou remover os que não tenham ação real.

**Atenção à arquitetura atual:** o schema ainda vincula cada usuário diretamente a uma única `empresa_id`, com papel/status/prioridade em `usuarios`. Para suportar várias organizações por conta, a próxima etapa deve introduzir uma associação `organizacao_membros` e migrar os dados gradualmente, mantendo compatibilidade com visitas, pastas, comentários e sessões. Não ativar o seletor multi-organização antes de essa validação server-side existir.

A especificação é um handoff de produto/arquitetura; não significa que convites por QR/link/código ou criação de organização já estejam habilitados.


## 19. Plano completo de design e navegação

O design da próxima fase está detalhado em [docs/PR40-DESIGN-ORGANIZACOES-COLABORACAO.md](./PR40-DESIGN-ORGANIZACOES-COLABORACAO.md). O documento especifica arquitetura da informação, shell desktop/mobile, seletor de organização, central e wizard de criação, gestão de pessoas, menus, descoberta por handle/QR/link/código/e-mail, convites, colaboração/revisão de laudos, notificações, atividade, estados visuais, design system, acessibilidade e QA.

**Regra especial para continuidade:** o agente estava trabalhando localmente em fatias antes de atingir o limite semanal. O checkout local pode conter mais trabalho do que a branch remota. Antes de implementar qualquer coisa, inventariar alterações staged/unstaged, commits locais e arquivos untracked; preservar o trabalho existente e criar uma matriz Concluído/Parcial/Quebrado/Ausente/Bloqueado. Não reconstruir telas que já estejam prontas e aprovadas.

**Escopo desta etapa:** design, navegação, estados e QA visual. Não implementar backend, banco, autorização, convites, QR/token, notificações ou APIs nesta fase. Usar dados existentes quando estiverem disponíveis; o que depender de backend ausente deve permanecer visualmente explicado e sem sucesso simulado. A PR continua Draft até revisão humana e QA.


## 20. Auditoria crítica e bloqueadores

A auditoria atualizada está em [docs/PR40-AUDITORIA-CRITICA-PLANO-E-BLOQUEADORES.md](./PR40-AUDITORIA-CRITICA-PLANO-E-BLOQUEADORES.md). Ela deve ser lida junto deste roadmap e prevalece sobre descrições antigas quando houver divergência entre documentação e código remoto.

**Bloqueadores principais identificados na branch auditada:**
- O gate geral não valida o status suspenso do membership.
- Pastas pessoais e laudos usam isolamento de tenant sem verificação suficiente de proprietário/grant.
- A criação de visita não preenche criadoPor.
- O default de papel no banco (`membro`) não pertence à lista canônica de papéis.
- Administradores podem promover papéis sem fluxo de transferência de propriedade; o bloqueio do último proprietário pode sofrer concorrência.
- O endpoint de conta permite alterar o nome da empresa sem autorização específica.
- O schema ainda vincula cada usuário a uma única empresa; membership multi-organização não foi implementado.

Os itens P0 impedem habilitar colaboração real até correção, teste negativo e revisão.

## 21. Estado de validação e evidência por SHA

Na auditoria, o HEAD observado antes das atualizações documentais era `2b442b7406ce77ad6d5126666ba404b1c74e595f`. A execução de CI associada a esse SHA e o status Vercel consultado retornaram sucesso. Isso não certifica QA visual manual nem valida autorização, isolamento ou prontidão para produção.

Depois de cada atualização de documentação/código:
1. Reconsultar o HEAD da branch.
2. Confirmar CI e deployment no SHA exato.
3. Guardar URL do preview, screenshots, lista de testes e responsável pela revisão.
4. Não copiar contagem de testes ou estado de deployment de SHA anterior.
5. Manter a PR Draft até os gates da auditoria estarem atendidos.


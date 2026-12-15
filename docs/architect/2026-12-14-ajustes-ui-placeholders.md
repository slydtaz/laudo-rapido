# Ajustes de abas, planos e remoção de placeholders

Status: aprovado - revisado por agente principal em 2026-12-14

## 1. Abas da organização com animação
- **Causa:** o `@media (prefers-reduced-motion: reduce)` global desligava a transição do `.lr-tabs-indicator` e o reveal do `.lr-reveal` mesmo quando a preferência do próprio site (`data-motion='completo'`) manda animar. As abas legais animavam porque a transição do `::before` não estava nessa media query.
- **Correção:** removidos esses overrides por media query; quem controla animação é `[data-motion='reduzido']` (preferência do site). O conteúdo das abas da organização agora usa `.org-conteudo-painel` com `key={pathname}` e animação `lr-security-page-in` (mesma das abas de privacidade), com `[data-motion='reduzido']` desligando. Aba ativa de rota também recebe cor de destaque.

## 2. Botões da vitrine de planos
- `/planos` está dentro do app autenticado; o CTA fixo "Entrar na conta" não fazia sentido.
- A página usa `usePlano()` (`/api/v1/plano`): o plano efetivo mostra **"Seu plano atual"**; os demais mostram **"Solicitar este plano"** linkando para `/feedback?categoria=melhoria&assunto=Solicitar o plano X`; durante o carregamento mostra "Carregando…".
- O formulário de feedback agora pré-preenche `categoria` e `assunto` pela query string.
- Novas chaves i18n nos 5 idiomas: `planosCtaAtual`, `planosCtaSolicitar`, `planosCtaAssunto`, `planosCtaCarregando`.

## 3. Placeholders/"backend pendente" removidos e ações reais
Subagente `explore` mapeou todas as ocorrências. Foram removidos os componentes de prévia estática `LaudosDesign`, `LaudosExtras`, `AccountSecurityExtra`, `AccountDeletionExtra`, `AlertasDemo` (código morto) e `WorkspaceDesign`, além das chaves i18n de demo e `navTrocaIndisponivel`.

- **Laudos:** `/laudos` redireciona para `/visitas` (histórico real) e `/laudos/novo` para `/visitas/nova` (criação real). `/laudos/[id]` ganhou leitor real via `GET /api/v1/visitas/[id]` (novo handler GET com fotos/assinatura), com links reais para PDF, link público, anexos e compartilhar. `/laudos/[id]/compartilhar` lista membros ativos, concede e remove permissões via `/api/v1/visitas/[id]/permissoes`. `/laudos/anexos` escolhe um laudo real e envia fotos via `/api/v1/visitas/[id]/fotos` (JPEG/PNG/WebP, redução no navegador).
- **Modelos:** `/modelos` lista via `GET /api/v1/modelos`; `/modelos/novo` salva de verdade via `POST /api/v1/modelos`, com campos e seções (`tipo: 'secao'`).
- **Compartilhados:** `/compartilhados` usa o novo `GET /api/v1/compartilhados` (recebidos por concessão e enviados por mim).
- **Segurança da conta:** `/conta/seguranca` mostra dados reais (e-mail verificado, provedor/senha, sessões, privacidade); `/conta/seguranca/email` mostra o e-mail e permite reenviar verificação pelo endpoint existente; `/conta/seguranca/dispositivos` lista sessões reais e encerra uma ou todas as outras via `GET/DELETE /api/v1/conta/sessoes` e `DELETE /api/v1/conta/sessoes/[id]`. As rotas mock de autenticador/recuperação redirecionam para a visão geral.
- **Exclusão/exportação:** `GET /api/v1/conta/exportar` gera JSON de portabilidade sem segredos; `GET/POST /api/v1/conta/exclusao` resume a conta, valida senha (ou e-mail em conta só Google), bloqueia se for único proprietário com outros membros ativos, registra protocolo como relato + e-mail à administração, suspende o acesso e encerra todas as sessões. As telas `/conta/excluir`, `/revisao` e `/confirmar` usam esses dados reais e mostram o protocolo.
- **Organização:** promover a proprietário ficou habilitado no modal de Pessoas (API real já validava; admin continua bloqueado pelo servidor). Suspender um membro agora apaga as sessões dele naquela organização. `POST /api/v1/organizacoes/[id]/sair` remove o vínculo do usuário e transfere sessão/empresa principal para outra organização ativa (bloqueia último proprietário e conta sem outra organização). `DELETE /api/v1/organizacoes/[id]` exige nome exato, só proprietário, sem outros membros ativos; apaga dados da organização e, se for a única do dono, encerra a conta. A aba Ajustes ganhou os modais reais e perdeu os cartões "Planejado/Indisponível"; a aba Papéis foi atualizada para a matriz real do servidor.
- **Outros textos:** fallback do login admin sem secret virou "GitHub OAuth não configurado"; textos de privacidade nos 5 idiomas e o link de segurança em Minha conta foram atualizados para refletir exportação/exclusão reais.

## Testes
- Removidos: `laudos-design.test.tsx`, `laudos-extras.test.tsx`, `account-extra-pages.test.tsx`, `workspace.test.tsx` (testavam as prévias).
- Adicionados: `paginas-reais.test.tsx`, `planos-cta.test.tsx`, `organizacao-acoes.test.ts` (PGlite: sair/excluir org, promoção, último proprietário, sessões na suspensão), `conta-rotas.test.ts` (PGlite: exportar, sessões, exclusão com senha/protocolo/suspensão).
- Atualizados: `feedback-ui.test.tsx` (pré-preenchimento), `rodape-legal.test.tsx` (novo texto de privacidade).

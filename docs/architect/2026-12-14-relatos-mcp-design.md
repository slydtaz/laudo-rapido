# Design — Canal de feedback e MCP administrativo do LaudoRápido

Status: aprovado - revisado por agente principal em 2026-12-14

## Objetivo
- Dar aos usuários uma aba no site para reportar erros, pedir melhorias ou fazer reclamações.
- Enviar cada relato por e-mail para o e-mail do LaudoRápido, acessível ao dono/agente, e guardar cópia no site.
- Expor dados e operações administrativas do site a um servidor MCP local, conectado ao OpenCode do dono.

## Abordagens consideradas
1. **Relato só por e-mail (sem store):** simples, mas o admin/MCP não conseguiria listar, filtrar ou mudar status, e uma falha do provedor perderia o relato. Descartado.
2. **Relato no banco (nova migração):** ideal em produção multi-instância, mas o banco de preview é DML-only e as migrações 0019+ não estão aplicadas; bloquearia a entrega local. Guardado como evolução futura.
3. **Escolhida — store local + e-mail via webhook:** relato salvo em `.data/admin/relatos.json` (mesmo padrão do store admin, com cache por mtime), enviado por um webhook dedicado do Make (`RELATOS_EMAIL_WEBHOOK_URL`) que usa a conexão Gmail "Suporte LaudoRápido" para entregar em `RELATOS_EMAIL`. Fallbacks: `EMAIL_WEBHOOK_URL` e `RESEND_API_KEY`. Sem provedor, o relato continua salvo com `emailStatus: nao-configurado`.
4. **MCP via endpoint HTTP autenticado:** exigiria nova rota pública e mais uma credencial de rede. Descartado.
5. **Escolhida — MCP local via stdio:** `mcp/laudo-admin/server.ts` roda com Node/tsx na máquina do site, usa o SDK oficial `@modelcontextprotocol/sdk` (v1.32.2, spec 2025-11-25), lê `.env.local` sem sobrescrever variáveis de ambiente existentes e acessa o store e o banco diretamente. Nenhuma porta nova é aberta.

## Decisões
- Rota `/feedback` no grupo `(app)`, item "Feedback" no grupo **Conta** da navegação lateral e no menu "Mais" do mobile.
- Formulário client com `useActionState`: tipo (Erro/Melhoria/Reclamação/Outro), assunto (3–120), descrição (10–4000), e-mail de retorno opcional, página atual oculta, honeypot invisível, limite de 5 envios/15 min em memória + 15/hora por autor no store. Validação com Zod no servidor.
- Server action usa `exigirAcesso` (sessão + allowlist/tenant) e registra evento `relato-recebido` na auditoria do admin (categoria `relatos`).
- Admin: nova aba **Relatos** com busca/categoria/status no cliente, cartões com detalhes, status de entrega do e-mail e troca de status via server action (`atualizarRelato`). KPI "Relatos abertos" na visão geral. Categoria `relatos` adicionada aos eventos/gráficos/filtros.
- MCP `laudo-rapido` (perfil admin, transporte stdio) com 10 tools:
  `laudo_resumo`, `laudo_eventos`, `laudo_atividade_suspeita`, `laudo_bloqueios`, `laudo_bloquear_ip`, `laudo_desbloquear_ip`, `laudo_relatos`, `laudo_atualizar_relato`, `laudo_usuarios`, `laudo_saude`.
- Escritas do MCP (`bloquear/desbloquear IP`, `atualizar relato`) são validadas, registradas na auditoria com autor `mcp:laudo-admin` e IP lógico `local`. O MCP nunca retorna senha/hash/OAuth; usuários expõem apenas e-mail, nome, papel, status, empresa e data.
- Registro no OpenCode em `~/.config/opencode/opencode.json` (`mcp.servers.laudo-rapido`), com backup do arquivo antes da alteração. O webhook fica somente no `.env.local`.

## Limitações / riscos
- O store `.data/admin` é local ao processo/máquina; em produção com múltiplas instâncias será necessário migrar relatos para o banco.
- O webhook do Make é uma URL-capability; está apenas no `.env.local` (não versionado).
- Tool MCP de escrita é poderosa por design (pedido do dono); a confirmação depende das permissões do host OpenCode.
- Sem anexos de imagem no relato nesta versão.

## Arquivos principais
- `src/lib/relatos/store.ts`, `email.ts`, `tipos.ts`
- `src/app/(app)/feedback/page.tsx`, `acoes.ts`, `src/components/FormularioFeedback.tsx`
- `src/components/admin/RelatosPanel.tsx`, `src/app/admin/page.tsx`, `acoes.ts`, `src/lib/admin/eventos.ts`
- `mcp/laudo-admin/server.ts`
- `tests/relatos.test.ts`, `tests/feedback-ui.test.tsx`, `tests/mcp-admin.test.ts`, `tests/admin-performance.test.tsx`
- `src/components/Icon.tsx`, `NavegacaoApp.tsx`, `src/lib/i18n/dicionario.ts`, `globals.css`, `admin.css`
- `.env.example` (nomes `RELATOS_EMAIL`, `RELATOS_EMAIL_WEBHOOK_URL`)

## Validação
- Testes unitários/UI/MCP + build de produção + submissão real pelo navegador (ver `docs/architect/2026-12-14-progresso.md`).

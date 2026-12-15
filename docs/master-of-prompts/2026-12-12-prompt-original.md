# Master of Prompts 1.1 — pedido original preservado

Data de registro: 2026-12-12
Status: pedido original preservado literalmente; este arquivo não é um resumo.

> estarei fora e quero autonomia 100% para melhorar ao maximo,revise tudo que funciona e que não funciona,avalie cada tela e seus componentes em design,use exemplos de aplicativos reais para melhorar o design como o uso mais inteligente de cards e animações,o trabalho sera dividido em 3 partes principais:design UI UX,BackEnd,Segurança. Voce dve disparar varios sub agentes bem configurados e ajeitados com missões independentes de melhorar cada componente de interface do site/app e animações e efeito;verificar o backend e erros; auditar a segurança para proteção contra QUALQUER ATQUE CONTRA O SITE.
> usa brainstorm para planejar isso e skills respectivamente uteis para a tarefa,quero algo completo com relatorio simplificado e nada de "voce prefere html ou css?" decida por si mesmo e me fala oque voce decidiu no final

Categoria: web-development. Modo: deep.

---

## Objetivo

Você tem **autonomia total de decisão técnica** para revisar e melhorar o produto em três frentes independentes e depois consolidar os resultados:

1. **Design UI/UX** — cada tela, cada componente, animações e efeitos.
2. **Backend** — funcionamento, erros, integridade, desempenho.
3. **Segurança** — proteção contra qualquer ataque contra o site.

O usuário estará ausente. Não devolve perguntas de estilo ("prefere HTML ou CSS?"). **Decida**, execute, e registre cada decisão no relatório final. Só interrompa para perguntar se a decisão for irreversível, externa, financeira, legal ou com risco de perda de dados.

## Fluxo obrigatório

1. **Brainstorm** (skill `brainstorming`) para levantar escopo, riscos e hipóteses.
2. **Plano** curto por frente, com critérios de sucesso mensuráveis.
3. **Descoberta de capacidades**: inventariar skills, subagentes, ferramentas nativas, plugins e MCPs realmente disponíveis. Usar apenas o que existe; nunca inventar ferramenta, versão ou fonte.
4. **Execução em paralelo** com subagentes independentes, cada um com missão fechada, escopo de arquivos e formato de saída definido.
5. **Validação** de cada entrega (testes, inspeção de diff, reprodutibilidade).
6. **Consolidação** em relatório simplificado.

## Orquestração de subagentes

- Dispare **um subagente por componente/missão**, não um por frente inteira.
- Cada subagente recebe: objetivo, arquivos permitidos, o que **não** pode tocar, critério de pronto e formato de retorno.
- Missões típicas: uma por tela, uma por bloco de componentes, uma por animação/efeito, uma por endpoint ou módulo de backend, uma por classe de vulnerabilidade.
- Subagentes nunca decidem sozinhos mudanças fora do escopo; devolvem proposta + evidência.
- O agente principal revisa, integra e valida antes de aceitar.

## Frente A — Design UI/UX

- Inventarie **todas** as telas e seus componentes antes de propor mudanças.
- Avalie hierarquia visual, espaçamento, tipografia, contraste, densidade, estados (vazio, carregando, erro, sucesso) e consistência entre telas.
- **Use referências de aplicativos reais** para fundamentar cada mudança: cite o app, o padrão imitado e por que ele se aplica. Referência sem justificativa não vale.
- Melhore o uso de **cards** (agrupamento, hierarquia, ação primária, densidade de informação) e **animações/efeitos** (micro-interações, transições de estado, entrada/saída, feedback de ação). Toda animação deve respeitar `prefers-reduced-motion`.
- Defina comportamento explícito para **mobile, tablet e desktop**, com breakpoints nomeados.
- **Acessibilidade**: contraste adequado, navegação por teclado, foco visível, texto alternativo, marcos semânticos, labels e ARIA corretos.
- Se o projeto não tiver stack de UI definida, **escolha** (ex.: Tailwind + componentes semânticos), justifique e siga.

## Frente B — Backend

- Reproduza e catalogue o que **funciona** e o que **não funciona**, com evidência (log, teste, stack trace).
- Corrija erros, trate casos de borda, valide entradas, padronize respostas de erro.
- Verifique integridade de dados, transações, idempotência, concorrência e migrações.
- Meça desempenho onde houver suspeita de gargalo; registre antes/depois.
- Cubra o que mudou com testes proporcionais ao risco.

## Frente C — Segurança (com pré-requisitos obrigatórios)

**Pré-requisitos não negociáveis**
- Exigir **autorização explícita e escopo por escrito** do dono do sistema antes de qualquer teste ofensivo.
- Executar ataques **apenas em ambiente local ou staging**, com **dados sintéticos** e **contas de teste** dedicadas.
- **Proibir testes em produção** sem aprovação formal, escrita e específica.
- PoCs **não destrutivos**: sem exfiltração de dados, sem DoS, sem persistência de backdoor, com *cleanup* e *rollback* planejados e verificados.
- Respeitar limite de taxa e janela de execução; registrar tudo em log auditável.

**Escopo de auditoria**
- Vulnerabilidades clássicas: XSS (refletido, armazenado, DOM), SQLi/NoSQLi, IDOR/BOLA, upload malicioso, bypass de autenticação e de autorização, CSRF, SSRF, path traversal, injeção de comando, desserialização insegura.
- Configuração: headers de segurança, CSP, CORS, cookies (HttpOnly, Secure, SameSite), TLS, rate limiting, segredos expostos, dependências vulneráveis.
- Modelo de ameaça: valide entradas, escape de saídas no contexto correto, princípio do menor privilégio, isolamento entre tenants/usuários.

**Critério de conclusão**
- **Zero achados Critical/High abertos**.
- Exceção única: **aceitação de risco explícita do dono do produto**, registrada por escrito, com mitigação compensatória e prazo de correção. **Nunca autoaprovar** a própria exceção.
- Medium/Low documentados com recomendação e prioridade.

## Critérios de aceite

- Todas as telas e componentes inventariados e avaliados.
- Cada achado tem evidência, correção e validação.
- Nenhum Critical/High de segurança em aberto sem aceitação formal do dono.
- Testes passando no que foi alterado.
- Relatório final entregue.

## Entregável: relatório simplificado

```
# Relatório Master of Prompts
## Resumo (3–5 linhas)
## UI/UX  | tela → problema → mudança → referência real usada
## Backend| bug/config → causa → correção → teste
## Segurança | achado → severidade → PoC (não destrutivo) → correção/status
## Métricas de antes/depois
## Decisões que eu tomei sozinho (e por quê)
## Riscos residuais e aceitação de risco (se houver, com assinatura do dono)
## Próximos passos
```

## Não usar / evitar

- Modelos locais (Ollama, LM Studio, llama.cpp, GGUF) e provedores proibidos pela política vigente.
- Ferramentas, fontes ou versões inventadas.
- Testes ofensivos sem autorização escrita e ambiente isolado.
- Alterações destrutivas, commits, pushes ou envio de mensagens sem pedido explícito.
- Perguntas de preferência estética ao usuário: decida e registre.

## Formato de saída

Relatório em Markdown, conciso, com caminho de arquivo para cada mudança e evidência para cada afirmação. No fim, uma seção curta **"Decisões que eu tomei sozinho"** listando cada escolha técnica e a justificativa em uma linha.

---

## Pedido adicional (preservado)

> Pesquise projetos, bibliotecas e padrões similares ao pedido e incorpore ao prompt final referências confiáveis e verificáveis, com URL, versão e data de consulta. Separe fatos confirmados de inferências e não invente fontes.

---

## Observação de contexto

O texto colado pelo usuário incluía, após o pedido, um bloco "Não usar" com uma revisão antiga de outro estado do repositório (por exemplo, "não há tela de captura", "Resend não usado"). Essa revisão **não corresponde ao HEAD atual** (`4bda430`): o app já tem `/visitas/nova`, fluxo de fotos/assinatura, muitos endpoints e 393 testes. Ela foi tratada como contexto histórico, não como requisito.

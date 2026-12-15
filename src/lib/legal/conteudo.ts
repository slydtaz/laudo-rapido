export type SecaoLegal = {
  titulo: string
  paragrafos: string[]
}

export type DocumentoLegal = {
  titulo: string
  vigencia: string
  aviso: string
  secoes: SecaoLegal[]
}

const VIGENCIA = '15/12/2026'
const AVISO_PTBR = 'A versão em português do Brasil prevalece em caso de divergência.'
const CONTATO = 'macedoartur1250@gmail.com'
const CONTROLADOR = 'Artur Fernandes Macêdo Vinhas'

export const DOCUMENTOS: Record<'privacidade' | 'termos' | 'cookies', DocumentoLegal> = {
  privacidade: {
    titulo: 'Política de Privacidade',
    vigencia: VIGENCIA,
    aviso: AVISO_PTBR,
    secoes: [
      {
        titulo: 'Controlador e canal de contato',
        paragrafos: [
          `O controlador dos dados tratados neste serviço é ${CONTROLADOR}, pessoa física, sem CNPJ informado.`,
          `O canal público de contato para assuntos de privacidade e para o titular é ${CONTATO}. Não há endereço postal informado nem encarregado de dados nomeado nesta versão; esse e-mail serve como canal de privacidade.`,
          'Quando um profissional habilitado utiliza um modelo da categoria Saúde, o profissional ou a organização responsável pelo atendimento é o controlador dos dados do paciente e o LaudoRápido atua como operador, tratando esses dados conforme as instruções do controlador e as obrigações legais aplicáveis.',
        ],
      },
      {
        titulo: 'Vigência e alterações',
        paragrafos: [
          'Esta política vale a partir da data de vigência indicada no início deste documento.',
          'Podemos atualizar este texto para refletir mudanças no serviço ou na lei. A versão atual e sua data de vigência ficam sempre disponíveis nesta página; alterações relevantes serão comunicadas pelo canal público de contato.',
        ],
      },
      {
        titulo: 'Dados tratados e finalidades',
        paragrafos: [
          'Conta: e-mail, nome, hash da senha, identificador `sub` do Google e, quando aplicável, do GitHub (incluindo login e e-mail informados pelo provedor), verificação de e-mail feita pelo provedor de identidade ou por código do LaudoRápido e vínculo de organização, usados para autenticar e manter a conta.',
          'Visitas: nome do cliente, tipo, observações, campos extras definidos no modelo escolhido e data de captura, usados para registrar a visita e entregar o laudo.',
          'Modelos: nome, descrição, categoria, campos, rótulos, vínculo de autoria e datas de criação/atualização, usados para montar e reutilizar a estrutura dos laudos na organização.',
          'Link de modelo `/m/:token`: enquanto ativo, permite que qualquer pessoa com o link visualize a estrutura do modelo e que uma pessoa autenticada, em plano que inclua modelos personalizados, salve uma cópia na própria organização. O link não expõe laudos nem dados de clientes, mas expõe os rótulos e tipos dos campos, que podem indicar a categoria de dados tratados — inclusive dados sensíveis.',
          'Mídias: fotos e assinaturas são armazenadas em bucket privado no Cloudflare R2 e entregues pelo servidor apenas a quem tem acesso ao laudo ou ao link de entrega.',
          'O link de entrega `/o/:token` é opaco, criado junto com o laudo e deve ser compartilhado apenas com o destinatário pretendido; quem recebe o link consegue visualizar o laudo liberado enquanto o laudo existir. Nesta versão o link não expira automaticamente nem possui botão de revogação; trate-o como confidencial e, se precisar interromper o acesso, solicite a exclusão do laudo pelo canal de contato.',
          'Colaboração: histórico de versões do laudo, comentários, propostas de alteração e permissões de acesso, usados para manter o trabalho em equipe e a rastreabilidade das alterações.',
          'Relatos e feedback: protocolo, categoria, título, descrição, página de origem, contato, e-mail do autor, organização, user-agent e datas, usados para analisar o relato e responder ao autor; o conteúdo é enviado por webhook ao e-mail de suporte configurado.',
          'Segurança e auditoria: eventos de atividade da organização (incluindo título do laudo e nome do cliente, ator, tipo e data), registros de auditoria administrativa com hash e máscara de IP, tentativas de login (chave derivada de IP + e-mail), sessões e tokens de verificação/redefinição, usados para autenticação, prevenção a fraude e segurança.',
          'Comunicações: endereço de e-mail e conteúdo de mensagens transacionais de verificação, redefinição de senha e alertas de laudo, enviados por webhook e provedor de e-mail.',
          'Publicidade e medição: o plano Gratuito exibe anúncios próprios; impressões e cliques são registrados com o identificador do anúncio, o tipo de evento, a organização e a data, sem IP nem perfilamento nessa medição. O domínio publica o arquivo `ads.txt` autorizando o Google AdSense como vendedor direto; nesta versão ainda não há script de anúncio do Google carregado nas páginas. Se ativarmos anúncios do Google com cookies ou identificadores, haverá aviso e consentimento prévio, com opção de rejeitar e retirar o consentimento.',
          'Preferências e dados locais: tema, idioma, movimento, sincronização automática, tamanho de texto, rascunhos, fila offline e tokens de entrega ficam no próprio aparelho, conforme detalhado na Política de Cookies.',
        ],
      },
      {
        titulo: 'Bases legais',
        paragrafos: [
          'Execução de contrato para os dados de conta, de visitas, de modelos e de comunicações necessárias para prestar o serviço.',
          'Legítimo interesse para segurança, prevenção a fraude, manutenção do serviço e medição agregada dos anúncios próprios.',
          'Obrigação legal quando a guarda ou a apresentação de dados for exigida por lei.',
          'Consentimento para cookies ou identificadores de publicidade de terceiros, caso sejam ativados, e para qualquer outro uso futuro que dependa dele. Hoje não há cookies publicitários de terceiros nem uso de dados de terceiros dependente de banner de consentimento.',
        ],
      },
      {
        titulo: 'Dados de terceiros',
        paragrafos: [
          'O técnico coleta nome, foto, assinatura e demais campos do cliente. O técnico é responsável pela origem lícita desses dados, pela base legal aplicável à coleta e por decidir com quem o link de entrega será compartilhado.',
          'Quando o modelo for usado para dados sensíveis, inclusive dados de saúde, o profissional habilitado responsável ou a organização atua como controlador e deve observar as exigências legais, do respectivo conselho profissional e os direitos do titular; o LaudoRápido apenas armazena, processa e entrega o conteúdo inserido como operador.',
        ],
      },
      {
        titulo: 'Compartilhamento e operadores',
        paragrafos: [
          'Usamos Google e GitHub (OAuth) para autenticação, provedor de e-mail por webhook para mensagens de verificação, recuperação e alertas, Cloudflare R2 (bucket privado) para mídia, Vercel para hospedagem e um provedor de Postgres para o banco de dados.',
          'O domínio publica `ads.txt` autorizando o Google AdSense como vendedor direto. Enquanto o script do AdSense não estiver ativo, nenhum dado é compartilhado com o Google para publicidade; se ativarmos anúncios de terceiros, o Google atuará como operador para exibição e medição de anúncios, com aviso e consentimento prévio.',
          'Não vendemos dados pessoais e não os compartilhamos para publicidade ou perfilamento de terceiros no estado atual do serviço.',
        ],
      },
      {
        titulo: 'Transferência internacional',
        paragrafos: [
          'Alguns operadores podem processar dados fora do Brasil. Quando isso ocorre, informamos a finalidade, o país de destino e o mecanismo de proteção adotado, nos termos da Resolução ANPD nº 19/2024. A relação dos operadores e o status da documentação de transferência ficam registrados no dossiê de conformidade deste serviço; solicitações de informação podem ser feitas pelo canal público de contato.',
        ],
      },
      {
        titulo: 'Retenção dos dados',
        paragrafos: [
          'Os cookies `sessao` e `oauth` expiram, respectivamente, em 7 dias e 10 minutos; os cookies do painel admin expiram em até 8 horas e estão detalhados na Política de Cookies. Tokens de verificação e redefinição têm validade curta.',
          'Visitas, fotos, assinaturas e modelos são mantidos enquanto a conta estiver ativa ou até pedido de exclusão. Laudos já emitidos preservam o conteúdo registrado mesmo que o modelo seja alterado ou excluído.',
          'Os eventos de atividade da organização são mantidos enquanto a conta estiver ativa. Os registros administrativos de auditoria são mantidos por limite de quantidade; a retenção por plano prevista no catálogo (Gratuito: 7 dias; Pro: 30 dias; Equipe: 90 dias; Enterprise: 365 dias) será aplicada quando o mecanismo correspondente for ativado.',
          'Não existe hoje rotina automática de expurgo; pedidos são atendidos manualmente pelo canal de contato. O pedido de exclusão suspende o acesso imediatamente e encerra as sessões; a eliminação ou anonimização é concluída pela administração conforme os prazos legais e as obrigações de guarda aplicáveis.',
        ],
      },
      {
        titulo: 'Direitos do titular',
        paragrafos: [
          'Nos termos do art. 18 da LGPD, você pode pedir confirmação da existência de tratamento, acesso, correção, anonimização, bloqueio, exclusão, portabilidade, informação sobre compartilhamento e revisão de decisões automatizadas.',
          `O atendimento é gratuito e segue os prazos legais. Envie sua solicitação para ${CONTATO}. Você também pode apresentar petição à Autoridade Nacional de Proteção de Dados (ANPD) quando julgar necessário.`,
          `Você pode exportar seus dados e registrar um pedido de exclusão diretamente em Minha conta > Excluir conta. O exercício desses direitos continua disponível ainda que o limite diário do plano Gratuito tenha sido atingido; dúvidas podem ser enviadas para ${CONTATO}.`,
        ],
      },
      {
        titulo: 'Uso condicional do serviço',
        paragrafos: [
          'O tratamento desses dados é condição para usar o serviço.',
          'Sem os dados de conta não é possível autenticar; sem os dados da visita e da mídia não é possível gerar e entregar o laudo. Além disso, o plano Gratuito está sujeito aos limites de 2 laudos por dia, uso apenas de modelos prontos e exibição de anúncios.',
        ],
      },
      {
        titulo: 'Segurança',
        paragrafos: [
          'A senha é verificada no servidor com Argon2; campos enviados pelo navegador não substituem credenciais nem concedem permissões. O corpo de login rejeita propriedades extras, e as rotas protegidas revalidam a sessão e o vínculo entre usuário e empresa no banco. O fluxo Google usa PKCE, os cookies de autenticação são HttpOnly, SameSite e Secure em produção, as consultas são parametrizadas e nenhum texto vindo do navegador é concatenado em SQL, as operações de visita são escopadas por tenant e a Content-Security-Policy usa nonce por requisição.',
          'O service worker não armazena dados pessoais nem páginas de conteúdo em cache; guarda apenas assets estáticos e a tela offline.',
        ],
      },
      {
        titulo: 'Incidentes',
        paragrafos: [
          `Comprometemo-nos a comunicar incidentes de segurança relevantes pelo canal público ${CONTATO}, com as informações disponíveis e dentro dos prazos aplicáveis, incluindo a Autoridade Nacional de Proteção de Dados (ANPD) e os titulares afetados quando a lei exigir.`,
        ],
      },
      {
        titulo: 'Crianças e adolescentes',
        paragrafos: [
          'O serviço não é dirigido a crianças e não busca coletar dados delas. Se dados de crianças ou adolescentes forem inseridos como parte de atendimento por profissional habilitado, o profissional ou a organização responsável deve observar o melhor interesse, as regras do ECA e da LGPD e a base legal aplicável.',
        ],
      },
      {
        titulo: 'Valor do PDF',
        paragrafos: [
          'O PDF é gerado pelo próprio usuário a partir das informações inseridas e tem valor documental entre as partes, mas não substitui perícia, laudo técnico regulamentado, prontuário, prescrição, parecer ou orientação jurídica. Não é emitido por conselho profissional, órgão público ou autoridade, e o profissional habilitado responsável responde pelo conteúdo e pelas exigências do respectivo conselho.',
        ],
      },
    ],
  },

  termos: {
    titulo: 'Termos de Uso',
    vigencia: VIGENCIA,
    aviso: AVISO_PTBR,
    secoes: [
      {
        titulo: 'Aceite e quem contrata',
        paragrafos: [
          'Ao usar o LaudoRápido, você declara ter lido e aceitado estes termos. Contrata o técnico que utiliza o serviço ou a empresa que ele representa.',
          'O uso do plano Gratuito implica aceite específico dos limites descritos nestes termos. Alterações relevantes serão comunicadas por e-mail ou aviso no app com antecedência e passam a valer a partir da data informada.',
        ],
      },
      {
        titulo: 'Descrição do serviço',
        paragrafos: [
          'O serviço permite captura de visitas com fotos e assinatura em modo offline-first, sincronização quando há conexão, geração de PDF no momento da visita e entrega por link opaco.',
        ],
      },
      {
        titulo: 'Planos, limites e recursos',
        paragrafos: [
          'O plano Gratuito permite criar até 2 laudos por dia por organização, usando somente os modelos prontos da biblioteca oficial, e exibe anúncios próprios. O limite é contado por dia no fuso de Brasília (UTC-3) e é reiniciado à meia-noite desse fuso.',
          'O limite não afeta laudos, PDFs nem links `/o/:token` já criados, que continuam acessíveis e exportáveis; modelos personalizados já existentes ficam bloqueados para novos usos e edição no plano Gratuito até a contratação de um plano pago. Ao atingir o limite diário, a criação de novos laudos fica bloqueada até o dia seguinte ou até a contratação de plano pago.',
          'Os planos pagos estão em desenvolvimento e ainda não podem ser contratados nesta versão. Quando disponíveis, terão anúncios desativados, criação de laudos sem o limite diário do Gratuito e modelos personalizados. Nenhuma cobrança é feita enquanto não houver contratação expressa.',
        ],
      },
      {
        titulo: 'Elegibilidade e acesso',
        paragrafos: [
          'O cadastro é gratuito e pode ser feito com e-mail e senha, Google ou GitHub. O acesso pode ser suspenso em caso de uso indevido ou violação destes termos; contas de convite seguem as regras da organização que as criou.',
        ],
      },
      {
        titulo: 'Responsabilidades do usuário',
        paragrafos: [
          'Você responde pela exatidão dos dados informados, pela licitude da coleta de fotos, da assinatura e dos campos extras do cliente e por compartilhar o link de entrega apenas com o destinatário.',
        ],
      },
      {
        titulo: 'Modelos personalizados e compartilhamento',
        paragrafos: [
          'A criação, edição, exclusão, compartilhamento e importação de modelos personalizados está disponível nos planos pagos. No plano Gratuito, você usa apenas os modelos prontos. Modelos já criados permanecem armazenados, mas ficam bloqueados para novos usos até o upgrade, e os laudos já emitidos mantêm a cópia das informações registradas mesmo que o modelo seja alterado ou excluído.',
          'Ao gerar um link `/m/:token`, você autoriza que outra conta visualize a estrutura do modelo e, em plano que permita modelos personalizados, salve uma cópia na própria organização. Revogue o link quando não quiser mais compartilhá-lo.',
          'Os modelos prontos, inclusive os da categoria Saúde, são apenas estruturas administrativas de campos. Não constituem laudo, diagnóstico, prescrição ou parecer, nem garantem validade perante conselho profissional, órgão de classe ou autoridade pública. O profissional habilitado responsável pela emissão responde pelo conteúdo, pelas exigências do respectivo conselho e pela base legal aplicável.',
        ],
      },
      {
        titulo: 'Anúncios e bloqueadores',
        paragrafos: [
          'O plano Gratuito é mantido por anúncios próprios exibidos em áreas do app, fora do laudo, do PDF e da página de entrega. Planos pagos não exibem anúncios.',
          'O app detecta localmente bloqueadores cosméticos de anúncios por meio de um elemento temporário, sem cookie e sem identificar o usuário. Quando o bloqueador é detectado, o app exibe um diálogo de aviso e limita o uso até que o bloqueador seja desativado; a tela de planos permanece acessível. A detecção pode apresentar falso positivo; se isso ocorrer, verifique extensões ativas ou recarregue a página.',
        ],
      },
      {
        titulo: 'Propriedade e licença',
        paragrafos: [
          'O conteúdo inserido permanece sob sua responsabilidade e titularidade. Você nos concede licença limitada para armazenar, processar e entregar esse conteúdo na forma de laudo.',
          'O PDF gerado a partir dos seus dados destina-se ao destinatário da visita e não cria direitos sobre marca, código ou estrutura do serviço.',
        ],
      },
      {
        titulo: 'Limitações',
        paragrafos: [
          'O funcionamento offline depende do aparelho e do armazenamento local; falhas de sincronização podem atrasar a disponibilidade do laudo no servidor.',
          'O plano Gratuito está sujeito ao limite de 2 laudos por dia, ao uso apenas de modelos prontos e à exibição de anúncios, sem aplicação retroativa a laudos já emitidos. Há limites práticos para tamanho de mídia e o serviço pode ficar indisponível por manutenção ou falha de infraestrutura, sem promessa de SLA nesta versão.',
        ],
      },
      {
        titulo: 'Suspensão e encerramento',
        paragrafos: [
          'Podemos suspender ou encerrar o acesso quando houver uso indevido, risco de segurança ou solicitação do titular da conta. A suspensão por falta de pagamento, quando houver cobrança futura, não impede o acesso aos dados já armazenados nem a exportação e exclusão, e será precedida de notificação quando aplicável.',
          'O tratamento dos dados nesses casos segue a Política de Privacidade, disponível na navegação deste documento.',
        ],
      },
      {
        titulo: 'Cobrança',
        paragrafos: [
          'Nenhuma cobrança é feita nesta versão.',
          'Se houver cobrança no futuro, os valores, a periodicidade, a forma de pagamento e as condições serão apresentados antes da contratação, sem alteração retroativa destes termos. A contratação futura observará o direito de arrependimento de 7 dias com devolução imediata, a renovação com aviso prévio, o cancelamento sem carência e a proibição de cobrança retroativa.',
        ],
      },
      {
        titulo: 'Lei aplicável e direitos',
        paragrafos: [
          'Lei brasileira e foro da comarca do controlador, sem afastar a competência do Juizado Especial Cível aplicável à relação de consumo.',
          'Nada nestes termos renuncia direitos previstos na LGPD ou no Código de Defesa do Consumidor (CDC), e não há cláusula que impeça o exercício desses direitos.',
        ],
      },
    ],
  },

  cookies: {
    titulo: 'Política de Cookies',
    vigencia: VIGENCIA,
    aviso: AVISO_PTBR,
    secoes: [
      {
        titulo: 'O que são cookies e armazenamento local',
        paragrafos: [
          'Cookie é um pequeno arquivo que o site guarda no navegador. O armazenamento local cumpre papel parecido, mas fica em áreas próprias do navegador, como localStorage e IndexedDB, e não é enviado a cada requisição.',
          'Nesta política listamos os mecanismos usados pelo LaudoRápido nesta versão e o que cada um faz.',
        ],
      },
      {
        titulo: 'Mecanismos utilizados',
        paragrafos: [
          '`sessao`: cookie essencial de autenticação, com validade de 7 dias, HttpOnly, SameSite=Lax e Secure em produção.',
          '`oauth`: cookie essencial do fluxo Google/GitHub, com validade de 10 minutos e os mesmos atributos de segurança do cookie de sessão.',
          '`sessao_admin` (validade de 8 horas), `admin_pendente` (15 minutos), `admin_oauth_google` e `admin_oauth_github`: cookies essenciais do painel administrativo, HttpOnly, SameSite e Secure em produção. O cookie de sessão admin é assinado e pode conter login do GitHub, e-mail do Google e hash de IP, usados para autenticar e auditar o acesso administrativo; são apagados ao sair do painel.',
          '`laudo-rapido:preferencias:v1`: entrada em localStorage com tema, idioma, movimento, sincronização automática e tamanho de texto.',
          '`laudo-rapido:fila-acoes:v1`: entrada em localStorage com o corpo de requisições pendentes de envio (incluindo dados da visita e, quando aplicável, mídia em base64), usada para reenviar ações que falharam.',
          '`laudo-rapido:tutorial:v1`: entrada em localStorage que registra se o tutorial de primeiro uso já foi exibido.',
          '`laudo-rapido-offline`: banco IndexedDB com rascunhos, fotos, assinaturas, fila offline e tokens de entrega `/o/:token` pendentes, mantido apenas no aparelho do usuário.',
          'Cache do service worker: guarda assets estáticos e a tela offline; não armazena dados pessoais, chamadas de API nem páginas de conteúdo.',
          'Os dois primeiros cookies são necessários para entrar e manter a sessão; os cookies de admin só existem no painel administrativo. Os dados locais ficam apenas no aparelho do usuário.',
        ],
      },
      {
        titulo: 'Publicidade, analytics e rastreadores',
        paragrafos: [
          'O plano Gratuito exibe anúncios próprios do LaudoRápido, entregues pelo nosso domínio, sem cookies publicitários de terceiros, pixels, perfilamento ou rastreadores de terceiros nesta versão. Não há analytics de terceiros. A medição de impressões e cliques é feita no servidor e associada ao anúncio, ao tipo de evento e à organização, sem IP nem identificação individual do usuário nessa medição.',
          'O domínio publica o arquivo `ads.txt` autorizando o Google AdSense como vendedor direto. Nesta versão ainda não há script de anúncio do Google carregado nas páginas; se ativarmos anúncios do Google com cookies ou identificadores, informaremos os operadores e finalidades, pediremos consentimento prévio com opção de rejeitar tudo e ofereceremos forma simples de retirar o consentimento.',
          'Planos pagos não exibem anúncios. A detecção de bloqueador usa um elemento temporário na página, sem cookie, sem identificar o usuário e sem enviar o resultado ao servidor; no plano Gratuito ela pode exibir um diálogo de aviso e limitar o uso até o bloqueador ser desativado.',
        ],
      },
      {
        titulo: 'Regra para uso futuro',
        paragrafos: [
          'Se entrar qualquer cookie não essencial, rede de anúncios de terceiros, pixel ou rastreador, passaremos a exigir opt-in granular, botão de rejeitar tudo e forma simples de retirar o consentimento, conforme orienta a ANPD.',
        ],
      },
      {
        titulo: 'Como limpar os dados locais',
        paragrafos: [
          'Você pode apagar cookies e dados do site nas configurações de privacidade do navegador, desinstalar o PWA ou limpar os dados do site no aparelho.',
          'Ao limpar o banco `laudo-rapido-offline` ou a fila local, visitas pendentes não sincronizadas e tokens de entrega salvos apenas no aparelho são perdidos. Exporte ou sincronize antes de apagar.',
        ],
      },
      {
        titulo: 'Atualização e privacidade',
        paragrafos: [
          'A data de atualização desta política aparece no início do documento.',
          'Para entender o tratamento dos dados pessoais, consulte a Política de Privacidade, disponível na navegação deste documento.',
        ],
      },
    ],
  },
}

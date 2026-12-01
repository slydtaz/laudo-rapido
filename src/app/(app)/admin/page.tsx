'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'

import { usePreferencias } from '@/components/ProvedorPreferencias'

type Aba = 'overview' | 'traffic' | 'events' | 'apis' | 'users' | 'integrity' | 'audit'
type Severidade = 'critical' | 'high' | 'medium' | 'low'
type Evento = { id: string; title: string; ip: string; route: string; severity: Severidade; status: 'open' | 'investigating' | 'mitigated'; time: string; count: string; detail: string; requestId: string; traceId: string; method: 'GET' | 'POST'; httpStatus: number; service: string; signal: string }

const TEXTOS: Record<string, Record<string, string>> = {
  ptBR: {
    eyebrow: 'CENTRO DE OPERAÇÕES', title: 'Painel administrativo', subtitle: 'Visibilidade operacional e resposta a incidentes do LaudoRápido.',
    demo: 'AMBIENTE DE DEMONSTRAÇÃO', demoText: 'Dados fictícios. Nenhum IP foi observado e nenhuma ação administrativa está conectada.',
    overview: 'Visão geral', traffic: 'Tráfego e IPs', events: 'Eventos', apis: 'APIs', users: 'Usuários', integrity: 'Integridade', audit: 'Auditoria',
    back: 'Voltar ao aplicativo', range: 'Últimas 24 horas', refresh: 'Atualizar', pending: 'Integração pendente',
    activeUsers: 'Usuários ativos (24h)', requests: 'Requisições (24h)', alerts: 'Alertas abertos', apiAvailability: 'Disponibilidade das APIs',
    trafficTitle: 'Volume de requisições', trafficHint: 'Distribuição demonstrativa por hora', topSources: 'Origens com maior volume',
    source: 'Origem', requestsShort: 'Requisições', endpoint: 'Endpoint mais acessado', lastSeen: 'Última atividade', action: 'Ação',
    inspect: 'Investigar', block: 'Bloquear IP', noBlock: 'Bloqueio indisponível até a integração do backend.',
    recentEvents: 'Eventos recentes', viewAll: 'Ver todos', severity: 'Severidade', category: 'Categoria', time: 'Horário', status: 'Estado',
    details: 'Detalhes da ocorrência', close: 'Fechar', evidence: 'Evidências', timeline: 'Linha do tempo', related: 'Requisições relacionadas',
    apisTitle: 'Saúde dos endpoints', apisHint: 'Latência, erros e volume por rota. Valores ilustrativos.',
    method: 'Método', latency: 'Latência p95', errorRate: 'Taxa de erro', health: 'Saúde',
    requestId: 'ID de correlação', httpStatus: 'Status HTTP', service: 'Serviço', signal: 'Sinal detectado', saturation: 'Saturação da infraestrutura', cpu: 'CPU', dbPool: 'Pool de conexões', storage: 'Armazenamento', queue: 'Fila de tarefas', capacityNote: 'Indicadores ilustrativos de capacidade. Não representam métricas reais.',
    usersTitle: 'Visão agregada de usuários', usersHint: 'Somente indicadores estatísticos. Nenhum dado pessoal individual é exibido.',
    totalAccounts: 'Contas cadastradas', activeSessions: 'Sessões ativas', mfa: 'Adoção de MFA', newAccounts: 'Novas contas (7d)',
    privacy: 'Privacidade por padrão', privacyText: 'Esta tela não mostra nomes, e-mails, documentos, telefones ou conteúdo de contas. Métricas individuais exigiriam justificativa e controle de acesso.',
    integrityTitle: 'Integridade e cadeia de entrega', integrityHint: 'O estado real depende da conexão com os provedores de CI e segurança.',
    pipeline: 'Pipeline de CI', code: 'Análise de código', dependencies: 'Dependências', secrets: 'Segredos', notConnected: 'Não conectado',
    auditTitle: 'Trilha administrativa', auditHint: 'Ações administrativas devem ser registradas no servidor, com ator, alvo, motivo e resultado.',
    actor: 'Responsável', change: 'Ação registrada', target: 'Alvo', result: 'Resultado',
    response: 'Resposta a incidentes', responseHint: 'Controles visuais preparados. A execução real ficará para a integração segura no backend.',
    blockTitle: 'Bloqueio de origem', blockText: 'Bloqueio temporário, desafio, desbloqueio e allowlist serão habilitados somente após validação de autorização, proxy confiável e auditoria no servidor.',
    configure: 'Configurações de alertas', thresholds: 'Limites e detecção', thresholdText: 'Os limites exibidos são exemplos. A política real deve ser definida e aplicada no servidor.',
    critical: 'Crítico', high: 'Alto', medium: 'Médio', low: 'Baixo', open: 'Aberto', investigating: 'Em análise', mitigated: 'Mitigado',
    all: 'Todos', search: 'Buscar por IP, rota ou evento', noEvents: 'Nenhum evento corresponde ao filtro.',
    detailPending: 'A consulta detalhada será conectada pelo agente. Esta ocorrência usa dados de demonstração.',
    mock: 'DEMO', statusHealthy: 'Normal', statusWarn: 'Atenção', statusDown: 'Indisponível',
    requestCount: 'Pico de requisições', authFailures: 'Falhas de autenticação', suspiciousPath: 'Varredura de rotas', rateLimit: 'Limite de taxa excedido',
    syntheticIp: 'IP de documentação', syntheticNote: 'Endereço reservado para exemplos. Não representa visitante real.',
    apiPending: 'Aguardando integração de telemetria', scanPending: 'Aguardando integração do scanner',
    deltaCritical: '2 críticos', period30Days: '30 dias', thresholdAuth: 'Rate limit · autenticação', threshold5xx: 'Erros 5xx', thresholdLogin: 'Falhas de login', time2m: 'há 2 min', time4m: 'há 4 min', time8m: 'há 8 min', failuresShort: 'falhas', routesShort: 'rotas', auditAdmin: 'Admin (demo)', auditSystem: 'Sistema', auditRuleViewed: 'Regra de alerta consultada', auditEventsOpened: 'Relatório de eventos aberto', auditHealthChecked: 'Verificação de saúde', auditRead: 'Leitura', auditComplete: 'Concluída', event2048Title: 'Pico de requisições', event2048Detail: 'Muitas tentativas de login em pouco tempo. Correlacione falhas, sessões e origem antes de classificar como ataque.', event2048Signal: 'Limite de taxa / login', event2047Title: 'Limite de taxa excedido', event2047Detail: 'Volume incomum na sincronização. Pode ser retry de cliente offline ou automação abusiva; examine padrões e respostas.', event2047Signal: 'Pico de requisições', event2046Title: 'Falhas de autenticação', event2046Detail: 'Falhas repetidas de autenticação. Evite exibir identificadores de contas no painel agregado; a investigação exige acesso autorizado.', event2046Signal: 'Falha de autenticação', event2045Title: 'Varredura de rotas', event2045Detail: 'Amostra de caminhos inexistentes. Pode ser crawler, scanner legítimo ou reconhecimento automatizado.', event2045Signal: 'Varredura de caminhos',
  },
  en: {
    eyebrow: 'OPERATIONS CENTER', title: 'Admin dashboard', subtitle: 'Operational visibility and incident response for LaudoRápido.',
    demo: 'DEMO ENVIRONMENT', demoText: 'Synthetic data. No IPs were observed and no administrative action is connected.',
    overview: 'Overview', traffic: 'Traffic & IPs', events: 'Events', apis: 'APIs', users: 'Users', integrity: 'Integrity', audit: 'Audit',
    back: 'Back to app', range: 'Last 24 hours', refresh: 'Refresh', pending: 'Integration pending',
    activeUsers: 'Active users (24h)', requests: 'Requests (24h)', alerts: 'Open alerts', apiAvailability: 'API availability',
    trafficTitle: 'Request volume', trafficHint: 'Illustrative hourly distribution', topSources: 'Highest-volume sources',
    source: 'Source', requestsShort: 'Requests', endpoint: 'Top endpoint', lastSeen: 'Last activity', action: 'Action',
    inspect: 'Investigate', block: 'Block IP', noBlock: 'Blocking unavailable until backend integration.',
    recentEvents: 'Recent events', viewAll: 'View all', severity: 'Severity', category: 'Category', time: 'Time', status: 'Status',
    details: 'Incident details', close: 'Close', evidence: 'Evidence', timeline: 'Timeline', related: 'Related requests',
    apisTitle: 'Endpoint health', apisHint: 'Latency, errors and volume by route. Illustrative values.',
    method: 'Method', latency: 'p95 latency', errorRate: 'Error rate', health: 'Health',
    requestId: 'Correlation ID', httpStatus: 'HTTP status', service: 'Service', signal: 'Detected signal', saturation: 'Infrastructure saturation', cpu: 'CPU', dbPool: 'Database pool', storage: 'Storage', queue: 'Job queue', capacityNote: 'Illustrative capacity indicators. These are not real metrics.',
    usersTitle: 'Aggregated user view', usersHint: 'Statistics only. No individual personal data is displayed.',
    totalAccounts: 'Registered accounts', activeSessions: 'Active sessions', mfa: 'MFA adoption', newAccounts: 'New accounts (7d)',
    privacy: 'Privacy by default', privacyText: 'This screen does not show names, emails, documents, phone numbers or account contents. Individual metrics require a justified purpose and access controls.',
    integrityTitle: 'Integrity & delivery chain', integrityHint: 'Real status depends on CI and security provider integrations.',
    pipeline: 'CI pipeline', code: 'Code analysis', dependencies: 'Dependencies', secrets: 'Secrets', notConnected: 'Not connected',
    auditTitle: 'Administrative trail', auditHint: 'Administrative actions must be recorded server-side with actor, target, reason and outcome.',
    actor: 'Actor', change: 'Recorded action', target: 'Target', result: 'Result',
    response: 'Incident response', responseHint: 'Visual controls are prepared. Real execution will be added through secure backend integration.',
    blockTitle: 'Source blocking', blockText: 'Temporary blocks, challenges, unblocks and allowlists will be enabled only after server-side authorization, trusted proxy validation and audit logging.',
    configure: 'Alert settings', thresholds: 'Thresholds & detection', thresholdText: 'Displayed thresholds are examples. Real policy must be defined and enforced server-side.',
    critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low', open: 'Open', investigating: 'Investigating', mitigated: 'Mitigated',
    all: 'All', search: 'Search by IP, route or event', noEvents: 'No events match this filter.',
    detailPending: 'Detailed lookup will be connected by the agent. This incident uses demo data.',
    mock: 'DEMO', statusHealthy: 'Healthy', statusWarn: 'Warning', statusDown: 'Unavailable',
    requestCount: 'Request spike', authFailures: 'Authentication failures', suspiciousPath: 'Path scanning', rateLimit: 'Rate limit exceeded',
    syntheticIp: 'Documentation IP', syntheticNote: 'Reserved example address. Does not represent a real visitor.',
    apiPending: 'Waiting for telemetry integration', scanPending: 'Waiting for scanner integration',
    deltaCritical: '2 critical', period30Days: '30 days', thresholdAuth: 'Rate limit · authentication', threshold5xx: '5xx errors', thresholdLogin: 'Login failures', time2m: '2 min ago', time4m: '4 min ago', time8m: '8 min ago', failuresShort: 'failures', routesShort: 'routes', auditAdmin: 'Admin (demo)', auditSystem: 'System', auditRuleViewed: 'Alert rule viewed', auditEventsOpened: 'Event report opened', auditHealthChecked: 'Health check', auditRead: 'Viewed', auditComplete: 'Completed', event2048Title: 'Request spike', event2048Detail: 'A high number of login attempts occurred in a short period. Correlate failures, sessions and source before classifying it as an attack.', event2048Signal: 'Login rate limit', event2047Title: 'Rate limit exceeded', event2047Detail: 'Unusual sync volume may be legitimate retries from an offline client or abusive automation. Examine patterns and server responses.', event2047Signal: 'Request burst', event2046Title: 'Authentication failures', event2046Detail: 'Repeated authentication failures. Keep account identifiers out of the aggregated dashboard; deeper investigation requires authorized access.', event2046Signal: 'Authentication failure', event2045Title: 'Route scanning', event2045Detail: 'A sample of requests to unknown paths. It may be a crawler, legitimate scanner or automated reconnaissance.', event2045Signal: 'Path scanning',
  },
  es: {
    eyebrow: 'CENTRO DE OPERACIONES', title: 'Panel administrativo', subtitle: 'Visibilidad operativa y respuesta a incidentes de LaudoRápido.',
    demo: 'ENTORNO DE DEMOSTRACIÓN', demoText: 'Datos ficticios. No se observaron IPs y ninguna acción administrativa está conectada.',
    overview: 'Resumen', traffic: 'Tráfico e IPs', events: 'Eventos', apis: 'APIs', users: 'Usuarios', integrity: 'Integridad', audit: 'Auditoría',
    back: 'Volver a la aplicación', range: 'Últimas 24 horas', refresh: 'Actualizar', pending: 'Integración pendiente',
    activeUsers: 'Usuarios activos (24h)', requests: 'Solicitudes (24h)', alerts: 'Alertas abiertas', apiAvailability: 'Disponibilidad de APIs',
    trafficTitle: 'Volumen de solicitudes', trafficHint: 'Distribución horaria ilustrativa', topSources: 'Orígenes con mayor volumen',
    source: 'Origen', requestsShort: 'Solicitudes', endpoint: 'Endpoint principal', lastSeen: 'Última actividad', action: 'Acción',
    inspect: 'Investigar', block: 'Bloquear IP', noBlock: 'Bloqueo no disponible hasta integrar el backend.',
    recentEvents: 'Eventos recientes', viewAll: 'Ver todos', severity: 'Severidad', category: 'Categoría', time: 'Hora', status: 'Estado',
    details: 'Detalles del incidente', close: 'Cerrar', evidence: 'Evidencias', timeline: 'Línea de tiempo', related: 'Solicitudes relacionadas',
    apisTitle: 'Salud de endpoints', apisHint: 'Latencia, errores y volumen por ruta. Valores ilustrativos.',
    method: 'Método', latency: 'Latencia p95', errorRate: 'Tasa de error', health: 'Salud',
    requestId: 'ID de correlación', httpStatus: 'Estado HTTP', service: 'Servicio', signal: 'Señal detectada', saturation: 'Saturación de infraestructura', cpu: 'CPU', dbPool: 'Pool de conexiones', storage: 'Almacenamiento', queue: 'Cola de tareas', capacityNote: 'Indicadores ilustrativos de capacidad. No son métricas reales.',
    usersTitle: 'Vista agregada de usuarios', usersHint: 'Solo indicadores estadísticos. No se muestran datos personales individuales.',
    totalAccounts: 'Cuentas registradas', activeSessions: 'Sesiones activas', mfa: 'Adopción de MFA', newAccounts: 'Nuevas cuentas (7d)',
    privacy: 'Privacidad por defecto', privacyText: 'Esta pantalla no muestra nombres, correos, documentos, teléfonos ni contenido de cuentas. Las métricas individuales requieren justificación y controles de acceso.',
    integrityTitle: 'Integridad y entrega', integrityHint: 'El estado real depende de la integración de CI y seguridad.',
    pipeline: 'Pipeline CI', code: 'Análisis de código', dependencies: 'Dependencias', secrets: 'Secretos', notConnected: 'No conectado',
    auditTitle: 'Registro administrativo', auditHint: 'Las acciones administrativas deben registrarse en el servidor con actor, objetivo, motivo y resultado.',
    actor: 'Responsable', change: 'Acción registrada', target: 'Objetivo', result: 'Resultado',
    response: 'Respuesta a incidentes', responseHint: 'Controles visuales preparados. La ejecución real se añadirá mediante integración segura del backend.',
    blockTitle: 'Bloqueo de origen', blockText: 'Los bloqueos temporales, desafíos, desbloqueos y listas permitidas solo se habilitarán tras validar autorización, proxy confiable y auditoría en el servidor.',
    configure: 'Configuración de alertas', thresholds: 'Límites y detección', thresholdText: 'Los límites mostrados son ejemplos. La política real debe definirse y aplicarse en el servidor.',
    critical: 'Crítico', high: 'Alto', medium: 'Medio', low: 'Bajo', open: 'Abierto', investigating: 'En análisis', mitigated: 'Mitigado',
    all: 'Todos', search: 'Buscar por IP, ruta o evento', noEvents: 'Ningún evento coincide con el filtro.',
    detailPending: 'La consulta detallada se conectará después. Este incidente usa datos de demostración.',
    mock: 'DEMO', statusHealthy: 'Normal', statusWarn: 'Atención', statusDown: 'No disponible',
    requestCount: 'Pico de solicitudes', authFailures: 'Fallos de autenticación', suspiciousPath: 'Escaneo de rutas', rateLimit: 'Límite de tasa excedido',
    syntheticIp: 'IP de documentación', syntheticNote: 'Dirección reservada para ejemplos. No representa a un visitante real.',
    apiPending: 'Esperando integración de telemetría', scanPending: 'Esperando integración del escáner',
    deltaCritical: '2 críticos', period30Days: '30 días', thresholdAuth: 'Límite de tasa · autenticación', threshold5xx: 'Errores 5xx', thresholdLogin: 'Fallos de inicio de sesión', time2m: 'hace 2 min', time4m: 'hace 4 min', time8m: 'hace 8 min', failuresShort: 'fallos', routesShort: 'rutas', auditAdmin: 'Admin (demo)', auditSystem: 'Sistema', auditRuleViewed: 'Regla de alerta consultada', auditEventsOpened: 'Informe de eventos abierto', auditHealthChecked: 'Comprobación de salud', auditRead: 'Lectura', auditComplete: 'Completada', event2048Title: 'Pico de solicitudes', event2048Detail: 'Muchas tentativas de inicio de sesión en poco tiempo. Correlacione fallos, sesiones y origen antes de clasificarlo como ataque.', event2048Signal: 'Límite de tasa / inicio de sesión', event2047Title: 'Límite de tasa excedido', event2047Detail: 'El volumen inusual de sincronización puede ser un reintento legítimo sin conexión o automatización abusiva. Revise patrones y respuestas.', event2047Signal: 'Pico de solicitudes', event2046Title: 'Fallos de autenticación', event2046Detail: 'Fallos de autenticación repetidos. Evite mostrar identificadores de cuentas en el panel agregado; la investigación requiere acceso autorizado.', event2046Signal: 'Fallo de autenticación', event2045Title: 'Escaneo de rutas', event2045Detail: 'Muestra de solicitudes a rutas inexistentes. Puede ser un crawler, un escáner legítimo o reconocimiento automatizado.', event2045Signal: 'Escaneo de rutas',
  },
  fr: {
    eyebrow: 'CENTRE DES OPÉRATIONS', title: 'Tableau de bord admin', subtitle: 'Visibilité opérationnelle et réponse aux incidents de LaudoRápido.',
    demo: 'ENVIRONNEMENT DE DÉMO', demoText: 'Données fictives. Aucune IP observée et aucune action administrative connectée.',
    overview: 'Vue générale', traffic: 'Trafic et IP', events: 'Événements', apis: 'APIs', users: 'Utilisateurs', integrity: 'Intégrité', audit: 'Audit',
    back: 'Retour à l’application', range: 'Dernières 24 heures', refresh: 'Actualiser', pending: 'Intégration en attente',
    activeUsers: 'Utilisateurs actifs (24h)', requests: 'Requêtes (24h)', alerts: 'Alertes ouvertes', apiAvailability: 'Disponibilité des APIs',
    trafficTitle: 'Volume des requêtes', trafficHint: 'Répartition horaire indicative', topSources: 'Sources au volume le plus élevé',
    source: 'Source', requestsShort: 'Requêtes', endpoint: 'Endpoint principal', lastSeen: 'Dernière activité', action: 'Action',
    inspect: 'Examiner', block: 'Bloquer IP', noBlock: 'Blocage indisponible avant intégration backend.',
    recentEvents: 'Événements récents', viewAll: 'Tout voir', severity: 'Sévérité', category: 'Catégorie', time: 'Heure', status: 'État',
    details: 'Détails de l’incident', close: 'Fermer', evidence: 'Preuves', timeline: 'Chronologie', related: 'Requêtes associées',
    apisTitle: 'État des endpoints', apisHint: 'Latence, erreurs et volume par route. Valeurs indicatives.',
    method: 'Méthode', latency: 'Latence p95', errorRate: 'Taux d’erreur', health: 'État',
    requestId: 'ID de corrélation', httpStatus: 'Statut HTTP', service: 'Service', signal: 'Signal détecté', saturation: 'Saturation de l’infrastructure', cpu: 'CPU', dbPool: 'Pool de connexions', storage: 'Stockage', queue: 'File de tâches', capacityNote: 'Indicateurs de capacité illustratifs. Ce ne sont pas des métriques réelles.',
    usersTitle: 'Vue agrégée des utilisateurs', usersHint: 'Indicateurs statistiques uniquement. Aucune donnée personnelle individuelle.',
    totalAccounts: 'Comptes inscrits', activeSessions: 'Sessions actives', mfa: 'Adoption MFA', newAccounts: 'Nouveaux comptes (7j)',
    privacy: 'Confidentialité par défaut', privacyText: 'Cette page ne montre ni noms, e-mails, documents, téléphones ni contenu de compte. Les métriques individuelles exigent une justification et des contrôles d’accès.',
    integrityTitle: 'Intégrité et livraison', integrityHint: 'Le statut réel dépend des intégrations CI et sécurité.',
    pipeline: 'Pipeline CI', code: 'Analyse du code', dependencies: 'Dépendances', secrets: 'Secrets', notConnected: 'Non connecté',
    auditTitle: 'Journal administratif', auditHint: 'Les actions administratives doivent être journalisées côté serveur avec auteur, cible, motif et résultat.',
    actor: 'Auteur', change: 'Action enregistrée', target: 'Cible', result: 'Résultat',
    response: 'Réponse aux incidents', responseHint: 'Contrôles visuels préparés. L’exécution réelle viendra avec une intégration backend sécurisée.',
    blockTitle: 'Blocage de source', blockText: 'Blocages temporaires, défis, déblocages et listes autorisées seront activés après validation de l’autorisation, du proxy fiable et de l’audit serveur.',
    configure: 'Paramètres des alertes', thresholds: 'Seuils et détection', thresholdText: 'Les seuils affichés sont des exemples. La politique réelle doit être définie et appliquée côté serveur.',
    critical: 'Critique', high: 'Élevé', medium: 'Moyen', low: 'Faible', open: 'Ouvert', investigating: 'En cours', mitigated: 'Atténué',
    all: 'Tous', search: 'Rechercher par IP, route ou événement', noEvents: 'Aucun événement ne correspond au filtre.',
    detailPending: 'La recherche détaillée sera connectée plus tard. Cet incident utilise des données de démonstration.',
    mock: 'DÉMO', statusHealthy: 'Normal', statusWarn: 'Attention', statusDown: 'Indisponible',
    requestCount: 'Pic de requêtes', authFailures: 'Échecs d’authentification', suspiciousPath: 'Scan de routes', rateLimit: 'Limite de débit dépassée',
    syntheticIp: 'IP de documentation', syntheticNote: 'Adresse réservée aux exemples. Ne représente aucun visiteur réel.',
    apiPending: 'En attente de télémétrie', scanPending: 'En attente du scanner',
    deltaCritical: '2 critiques', period30Days: '30 jours', thresholdAuth: 'Limite de débit · authentification', threshold5xx: 'Erreurs 5xx', thresholdLogin: 'Échecs de connexion', time2m: 'il y a 2 min', time4m: 'il y a 4 min', time8m: 'il y a 8 min', failuresShort: 'échecs', routesShort: 'routes', auditAdmin: 'Admin (démo)', auditSystem: 'Système', auditRuleViewed: 'Règle d’alerte consultée', auditEventsOpened: 'Rapport d’événements ouvert', auditHealthChecked: 'Vérification de santé', auditRead: 'Consultation', auditComplete: 'Terminée', event2048Title: 'Pic de requêtes', event2048Detail: 'De nombreuses tentatives de connexion ont eu lieu en peu de temps. Corrélez les échecs, les sessions et la source avant de conclure à une attaque.', event2048Signal: 'Limite de débit · connexion', event2047Title: 'Limite de débit dépassée', event2047Detail: 'Le volume de synchronisation inhabituel peut venir de nouvelles tentatives hors ligne ou d’une automatisation abusive. Examinez les tendances et les réponses.', event2047Signal: 'Pic de requêtes', event2046Title: 'Échecs d’authentification', event2046Detail: 'Échecs d’authentification répétés. N’affichez pas d’identifiants de compte dans le tableau agrégé ; l’enquête exige un accès autorisé.', event2046Signal: 'Échec d’authentification', event2045Title: 'Analyse des routes', event2045Detail: 'Échantillon de chemins inconnus. Il peut s’agir d’un crawler, d’un scanner légitime ou d’une reconnaissance automatisée.', event2045Signal: 'Analyse des chemins',
  },
  de: {
    eyebrow: 'OPERATIONSZENTRUM', title: 'Admin-Dashboard', subtitle: 'Betriebsübersicht und Reaktion auf Vorfälle für LaudoRápido.',
    demo: 'DEMOUMGEBUNG', demoText: 'Fiktive Daten. Keine IPs wurden beobachtet und keine Admin-Aktion ist verbunden.',
    overview: 'Übersicht', traffic: 'Traffic & IPs', events: 'Ereignisse', apis: 'APIs', users: 'Benutzer', integrity: 'Integrität', audit: 'Audit',
    back: 'Zurück zur App', range: 'Letzte 24 Stunden', refresh: 'Aktualisieren', pending: 'Integration ausstehend',
    activeUsers: 'Aktive Benutzer (24h)', requests: 'Anfragen (24h)', alerts: 'Offene Warnungen', apiAvailability: 'API-Verfügbarkeit',
    trafficTitle: 'Anfragevolumen', trafficHint: 'Beispielhafte Stundenverteilung', topSources: 'Quellen mit höchstem Volumen',
    source: 'Quelle', requestsShort: 'Anfragen', endpoint: 'Häufigster Endpoint', lastSeen: 'Letzte Aktivität', action: 'Aktion',
    inspect: 'Untersuchen', block: 'IP sperren', noBlock: 'Sperren erst nach Backend-Integration verfügbar.',
    recentEvents: 'Neueste Ereignisse', viewAll: 'Alle anzeigen', severity: 'Schweregrad', category: 'Kategorie', time: 'Zeit', status: 'Status',
    details: 'Vorfallsdetails', close: 'Schließen', evidence: 'Belege', timeline: 'Zeitachse', related: 'Zugehörige Anfragen',
    apisTitle: 'Endpoint-Zustand', apisHint: 'Latenz, Fehler und Volumen je Route. Beispielwerte.',
    method: 'Methode', latency: 'p95-Latenz', errorRate: 'Fehlerrate', health: 'Zustand',
    requestId: 'Korrelations-ID', httpStatus: 'HTTP-Status', service: 'Dienst', signal: 'Erkanntes Signal', saturation: 'Infrastrukturauslastung', cpu: 'CPU', dbPool: 'Datenbank-Pool', storage: 'Speicher', queue: 'Aufgabenwarteschlange', capacityNote: 'Beispielhafte Kapazitätsindikatoren. Keine realen Messwerte.',
    usersTitle: 'Aggregierte Benutzeransicht', usersHint: 'Nur statistische Kennzahlen. Keine individuellen personenbezogenen Daten.',
    totalAccounts: 'Registrierte Konten', activeSessions: 'Aktive Sitzungen', mfa: 'MFA-Nutzung', newAccounts: 'Neue Konten (7T)',
    privacy: 'Datenschutz standardmäßig', privacyText: 'Diese Ansicht zeigt keine Namen, E-Mails, Dokumente, Telefonnummern oder Kontoinhalte. Individuelle Kennzahlen benötigen Zweckbindung und Zugriffskontrollen.',
    integrityTitle: 'Integrität und Bereitstellung', integrityHint: 'Der echte Status hängt von CI- und Sicherheitsintegrationen ab.',
    pipeline: 'CI-Pipeline', code: 'Codeanalyse', dependencies: 'Abhängigkeiten', secrets: 'Secrets', notConnected: 'Nicht verbunden',
    auditTitle: 'Admin-Protokoll', auditHint: 'Admin-Aktionen müssen serverseitig mit Akteur, Ziel, Grund und Ergebnis protokolliert werden.',
    actor: 'Akteur', change: 'Protokollierte Aktion', target: 'Ziel', result: 'Ergebnis',
    response: 'Vorfallreaktion', responseHint: 'Visuelle Steuerelemente vorbereitet. Echte Ausführung folgt über sichere Backend-Integration.',
    blockTitle: 'Quell-IP-Sperre', blockText: 'Temporäre Sperren, Challenges, Entsperrungen und Allowlist werden erst nach Prüfung von Autorisierung, vertrauenswürdigem Proxy und Server-Audit aktiviert.',
    configure: 'Alarm-Einstellungen', thresholds: 'Grenzwerte und Erkennung', thresholdText: 'Die angezeigten Grenzwerte sind Beispiele. Die echte Richtlinie muss serverseitig festgelegt und durchgesetzt werden.',
    critical: 'Kritisch', high: 'Hoch', medium: 'Mittel', low: 'Niedrig', open: 'Offen', investigating: 'In Prüfung', mitigated: 'Abgemildert',
    all: 'Alle', search: 'Nach IP, Route oder Ereignis suchen', noEvents: 'Keine Ereignisse entsprechen dem Filter.',
    detailPending: 'Die Detailabfrage wird später verbunden. Dieser Vorfall nutzt Demodaten.',
    mock: 'DEMO', statusHealthy: 'Normal', statusWarn: 'Achtung', statusDown: 'Nicht verfügbar',
    requestCount: 'Anfragespitze', authFailures: 'Authentifizierungsfehler', suspiciousPath: 'Routen-Scan', rateLimit: 'Rate-Limit überschritten',
    syntheticIp: 'Dokumentations-IP', syntheticNote: 'Reservierte Beispieladresse. Kein echter Besucher.',
    apiPending: 'Wartet auf Telemetrieintegration', scanPending: 'Wartet auf Scannerintegration',
    deltaCritical: '2 kritisch', period30Days: '30 Tage', thresholdAuth: 'Rate-Limit · Authentifizierung', threshold5xx: '5xx-Fehler', thresholdLogin: 'Anmeldefehler', time2m: 'vor 2 Min.', time4m: 'vor 4 Min.', time8m: 'vor 8 Min.', failuresShort: 'Fehler', routesShort: 'Pfade', auditAdmin: 'Admin (Demo)', auditSystem: 'System', auditRuleViewed: 'Alarmregel aufgerufen', auditEventsOpened: 'Ereignisbericht geöffnet', auditHealthChecked: 'Zustandsprüfung', auditRead: 'Angesehen', auditComplete: 'Abgeschlossen', event2048Title: 'Anfragespitze', event2048Detail: 'In kurzer Zeit gab es viele Anmeldeversuche. Fehler, Sitzungen und Quelle korrelieren, bevor der Vorgang als Angriff eingestuft wird.', event2048Signal: 'Anmelde-Rate-Limit', event2047Title: 'Rate-Limit überschritten', event2047Detail: 'Das ungewöhnliche Sync-Volumen kann von legitimen Offline-Wiederholungen oder missbräuchlicher Automatisierung stammen. Muster und Antworten prüfen.', event2047Signal: 'Anfragespitze', event2046Title: 'Authentifizierungsfehler', event2046Detail: 'Wiederholte Authentifizierungsfehler. Keine Konto-IDs im aggregierten Dashboard anzeigen; eine Detailprüfung erfordert autorisierten Zugriff.', event2046Signal: 'Authentifizierungsfehler', event2045Title: 'Routen-Scan', event2045Detail: 'Stichprobe unbekannter Pfade. Möglich sind ein Crawler, ein legitimer Scanner oder automatisierte Aufklärung.', event2045Signal: 'Pfad-Scan',
  },
}

const SERIES = [18, 22, 17, 26, 31, 24, 37, 42, 34, 48, 55, 46, 61, 58, 49, 67, 73, 62, 79, 70, 85, 76, 92, 81]
const IP_ROWS = [
  { ip: '203.0.113.24', requests: 8420, route: '/api/v1/auth/login', seen: 'time2m', level: 'high' as Severidade, country: 'BR' },
  { ip: '198.51.100.18', requests: 5180, route: '/api/v1/visitas/sync', seen: 'time4m', level: 'medium' as Severidade, country: 'US' },
  { ip: '192.0.2.77', requests: 2940, route: '/api/v1/conta', seen: 'time8m', level: 'low' as Severidade, country: 'BR' },
]
const EVENTS: Evento[] = [
  { id: 'EVT-2048', title: 'Pico de requisições', ip: '203.0.113.24', route: '/api/v1/auth/login', severity: 'high', status: 'investigating', time: '16:42:08', count: '1.240 req / 5 min', detail: 'Sequência de tentativas de autenticação acima do padrão demonstrativo. É necessário correlacionar falhas, sessões e origem antes de classificar como ataque.', requestId: 'req_demo_7F2A', traceId: 'trace_demo_91AC', method: 'POST', httpStatus: 429, service: 'Auth API', signal: 'Rate limit / login' },
  { id: 'EVT-2047', title: 'Limite de taxa excedido', ip: '198.51.100.18', route: '/api/v1/visitas/sync', severity: 'medium', status: 'open', time: '16:37:51', count: '860 req / 5 min', detail: 'Volume elevado de sincronização. Pode representar retry legítimo de cliente offline ou automação abusiva; verificar distribuição temporal e respostas do servidor.', requestId: 'req_demo_61B4', traceId: 'trace_demo_33D0', method: 'POST', httpStatus: 429, service: 'Sync API', signal: 'Burst de requisições' },
  { id: 'EVT-2046', title: 'Falhas de autenticação', ip: '203.0.113.24', route: '/api/v1/auth/login', severity: 'high', status: 'open', time: '16:31:19', count: '38 falhas / 3 min', detail: 'Falhas consecutivas em autenticação. Não exibir identificadores de contas no painel agregado; investigação detalhada exige trilha autorizada.', requestId: 'req_demo_0A81', traceId: 'trace_demo_6E42', method: 'POST', httpStatus: 401, service: 'Auth API', signal: 'Falha de autenticação' },
  { id: 'EVT-2045', title: 'Varredura de rotas', ip: '192.0.2.77', route: '/api/v1/unknown', severity: 'low', status: 'mitigated', time: '15:58:02', count: '74 rotas / 2 min', detail: 'Amostra de caminhos inexistentes. O padrão pode vir de crawler, scanner legítimo ou reconhecimento automatizado.', requestId: 'req_demo_4C19', traceId: 'trace_demo_8D31', method: 'GET', httpStatus: 404, service: 'Edge / Router', signal: 'Varredura de caminhos' },
]
const SATURATION_ROWS = [
  { key: 'cpu', value: 62 },
  { key: 'dbPool', value: 71 },
  { key: 'storage', value: 38 },
  { key: 'queue', value: 24 },
]
const API_ROWS = [
  { method: 'POST', route: '/api/v1/auth/login', volume: 12800, latency: 184, errors: 2.4, health: 'warn' },
  { method: 'POST', route: '/api/v1/visitas/sync', volume: 8200, latency: 236, errors: 0.8, health: 'healthy' },
  { method: 'GET', route: '/api/v1/conta', volume: 4100, latency: 92, errors: 0.1, health: 'healthy' },
  { method: 'GET', route: '/api/v1/configuracao', volume: 2700, latency: 310, errors: 4.2, health: 'warn' },
]
const AUDIT_ROWS = [
  { actor: 'auditAdmin', action: 'auditRuleViewed', target: 'rate-limit / auth', result: 'auditRead', time: '16:40:12' },
  { actor: 'auditAdmin', action: 'auditEventsOpened', target: 'EVT-2048', result: 'auditRead', time: '16:32:04' },
  { actor: 'auditSystem', action: 'auditHealthChecked', target: 'API / health', result: 'auditComplete', time: '16:00:00' },
]

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const props = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const }
  switch (name) {
    case 'overview': return <svg {...props}><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="5" rx="2" /><rect x="13" y="10" width="8" height="11" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /></svg>
    case 'traffic': return <svg {...props}><path d="M3 18h18M5 15l4-5 4 3 6-8" /><path d="M15 5h4v4" /></svg>
    case 'events': return <svg {...props}><path d="M12 3 2.8 19h18.4L12 3Z" /><path d="M12 9v4m0 3h.01" /></svg>
    case 'apis': return <svg {...props}><path d="M8 8 4 12l4 4m8-8 4 4-4 4m-3-11-2 14" /></svg>
    case 'users': return <svg {...props}><circle cx="9" cy="8" r="3" /><path d="M3 20c.5-3.2 2.5-5 6-5s5.5 1.8 6 5M16 5.5a3 3 0 0 1 0 5.8M17 15c2.2.4 3.5 2 4 5" /></svg>
    case 'integrity': return <svg {...props}><path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></svg>
    case 'audit': return <svg {...props}><path d="M7 3h10l3 3v15H4V3h3Zm9 0v4h4M8 12h8M8 16h8" /></svg>
    case 'shield': return <svg {...props}><path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z" /></svg>
    case 'clock': return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    case 'pulse': return <svg {...props}><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>
    case 'lock': return <svg {...props}><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
    default: return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" /></svg>
  }
}

function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={'admin-badge admin-badge-' + tone}>{children}</span>
}

function Metric({ label, value, delta, icon, tone = 'brand' }: { label: string; value: string; delta: string; icon: string; tone?: string }) {
  return (
    <article className="admin-panel admin-metric">
      <div className="flex items-start justify-between gap-3">
        <span className="admin-metric-icon"><Icon name={icon} size={19} /></span>
        <Badge tone={tone}>{delta}</Badge>
      </div>
      <p className="mt-4 text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold tracking-tight">{value}</p>
    </article>
  )
}

export default function AdminPage() {
  const { preferencias } = usePreferencias()
  const t = (key: string) => TEXTOS[preferencias.idioma]?.[key] ?? TEXTOS.ptBR[key] ?? key
  const locais: Record<string, string> = { ptBR: 'pt-BR', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE' }
  const locale = locais[preferencias.idioma] ?? 'pt-BR'
  const numero = (valor: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(valor)
  const compacto = (valor: number) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(valor)
  const percentual = (valor: number) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(valor)
  const diasSemana: Record<string, string[]> = { ptBR: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'], es: ['D', 'L', 'M', 'X', 'J', 'V', 'S'], fr: ['D', 'L', 'M', 'M', 'J', 'V', 'S'], de: ['S', 'M', 'D', 'M', 'D', 'F', 'S'] }
  const prefixosEvento: Record<string, string> = { 'EVT-2048': 'event2048', 'EVT-2047': 'event2047', 'EVT-2046': 'event2046', 'EVT-2045': 'event2045' }
  function textoEvento(evento: (typeof EVENTS)[number], parte: 'Title' | 'Detail' | 'Signal') { return t(prefixosEvento[evento.id] + parte) }
  function formatarContagem(evento: (typeof EVENTS)[number]) {
    const dados: Record<string, [number, string, number]> = { 'EVT-2048': [1240, 'requestsShort', 5], 'EVT-2047': [860, 'requestsShort', 5], 'EVT-2046': [38, 'failuresShort', 3], 'EVT-2045': [74, 'routesShort', 2] }
    const [quantidade, unidade, minutos] = dados[evento.id]
    return `${numero(quantidade)} ${t(unidade).toLocaleLowerCase(locale)} / ${minutos} min`
  }
  const [aba, setAba] = useState<Aba>('overview')
  const [filtro, setFiltro] = useState('all')
  const [busca, setBusca] = useState('')
  const [selecionado, setSelecionado] = useState<(typeof EVENTS)[number] | null>(null)
  const modalRef = useRef<HTMLElement | null>(null)
  const botaoFecharRef = useRef<HTMLButtonElement | null>(null)
  const focoAnteriorRef = useRef<HTMLElement | null>(null)

  function abrirOcorrencia(evento: (typeof EVENTS)[number], origem?: HTMLElement) {
    focoAnteriorRef.current = origem ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    setSelecionado(evento)
  }

  function fecharOcorrencia() {
    setSelecionado(null)
  }

  useEffect(() => {
    if (!selecionado) {
      focoAnteriorRef.current?.focus()
      return
    }
    botaoFecharRef.current?.focus()
    function tratarTeclado(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setSelecionado(null)
        return
      }
      if (event.key !== 'Tab' || !modalRef.current) return
      const focaveis = modalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (focaveis.length === 0) return
      const primeiro = focaveis[0]
      const ultimo = focaveis[focaveis.length - 1]
      if (event.shiftKey && document.activeElement === primeiro) {
        event.preventDefault()
        ultimo.focus()
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault()
        primeiro.focus()
      }
    }
    window.addEventListener('keydown', tratarTeclado)
    return () => window.removeEventListener('keydown', tratarTeclado)
  }, [selecionado])

  const eventosVisiveis = useMemo(() => EVENTS.filter((evento) => {
    const pesquisavel = [textoEvento(evento, 'Title'), textoEvento(evento, 'Detail'), textoEvento(evento, 'Signal'), evento.ip, evento.route, evento.id, evento.requestId, evento.service].join(' ')
    return pesquisavel.toLowerCase().includes(busca.toLowerCase()) && (filtro === 'all' || evento.severity === filtro)
  }), [busca, filtro, locale])

  const abas: Array<{ id: Aba; label: string; icon: string }> = [
    { id: 'overview', label: t('overview'), icon: 'overview' },
    { id: 'traffic', label: t('traffic'), icon: 'traffic' },
    { id: 'events', label: t('events'), icon: 'events' },
    { id: 'apis', label: t('apis'), icon: 'apis' },
    { id: 'users', label: t('users'), icon: 'users' },
    { id: 'integrity', label: t('integrity'), icon: 'integrity' },
    { id: 'audit', label: t('audit'), icon: 'audit' },
  ]

  const chartPoints = SERIES.map((value, index) => (index * 32) + ',' + (116 - value)).join(' ')
  const chartArea = '0,116 ' + chartPoints + ' 736,116'

  function severidade(value: Severidade) {
    return <Badge tone={value}>{t(value)}</Badge>
  }

  function estado(value: string) {
    if (value === 'mitigated') return <Badge tone="success">{t('mitigated')}</Badge>
    if (value === 'investigating') return <Badge tone="warning">{t('investigating')}</Badge>
    return <Badge tone="neutral">{t('open')}</Badge>
  }

  function cabecalhoSecao(titulo: string, descricao: string) {
    return <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">{titulo}</h2><p className="mt-1 text-sm text-muted">{descricao}</p></div><Badge tone="demo">{t('mock')}</Badge></div>
  }

  function navegarAbas(event: ReactKeyboardEvent<HTMLButtonElement>, indice: number) {
    const ultimo = abas.length - 1
    let proximo = indice
    if (event.key === 'ArrowRight') proximo = indice === ultimo ? 0 : indice + 1
    else if (event.key === 'ArrowLeft') proximo = indice === 0 ? ultimo : indice - 1
    else if (event.key === 'Home') proximo = 0
    else if (event.key === 'End') proximo = ultimo
    else return

    event.preventDefault()
    const destino = abas[proximo]
    setAba(destino.id)
    document.getElementById('admin-tab-' + destino.id)?.focus()
  }

  return (
    <main className="admin-shell space-y-6">
      <header className="admin-heading reveal">
        <div className="min-w-0">
          <p className="eyebrow">{t('eyebrow')}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1>{t('title')}</h1>
            <Badge tone="demo">{t('demo')}</Badge>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{t('subtitle')}</p>
        </div>
        <Link href="/" className="btn btn-ghost min-h-11"><span aria-hidden="true">←</span>{t('back')}</Link>
      </header>

      <section className="admin-demo-banner" role="note">
        <span className="admin-demo-icon"><Icon name="shield" size={19} /></span>
        <div className="min-w-0"><p className="text-sm font-semibold">{t('demo')}</p><p className="mt-0.5 text-xs leading-relaxed">{t('demoText')}</p></div>
        <span className="admin-demo-tag">{t('mock')}</span>
      </section>

      <nav className="admin-tabs" role="tablist" aria-label={t('title')}>
        {abas.map((item, indice) => (
          <button
            key={item.id}
            id={'admin-tab-' + item.id}
            type="button"
            role="tab"
            aria-selected={aba === item.id}
            aria-controls={'admin-panel-' + item.id}
            tabIndex={aba === item.id ? 0 : -1}
            onClick={() => setAba(item.id)}
            onKeyDown={(event) => navegarAbas(event, indice)}
            className={'admin-tab' + (aba === item.id ? ' is-active' : '')}
          >
            <Icon name={item.icon} size={16} /><span>{item.label}</span>
          </button>
        ))}
      </nav>

      {aba !== 'overview' && <div id="admin-panel-overview" role="tabpanel" aria-labelledby="admin-tab-overview" hidden />}
      {aba === 'overview' && (
        <div id="admin-panel-overview" role="tabpanel" aria-labelledby="admin-tab-overview" tabIndex={0} className="space-y-5 reveal">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">{t('range')} · <span className="font-medium text-fg">{t('pending')}</span></p>
            <button type="button" className="btn btn-ghost min-h-10" disabled title={t('apiPending')}><Icon name="pulse" size={16} />{t('refresh')}</button>
          </div>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label={t('activeUsers')} value={numero(1284)} delta={'+' + percentual(0.082)} icon="users" />
            <Metric label={t('requests')} value={compacto(84600)} delta={'+' + percentual(0.124)} icon="traffic" />
            <Metric label={t('alerts')} value={numero(7)} delta={t('deltaCritical')} icon="events" tone="warning" />
            <Metric label={t('apiAvailability')} value={percentual(0.9994)} delta={t('period30Days')} icon="pulse" tone="success" />
          </section>
          <section className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
            <article className="admin-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{t('trafficTitle')}</h2><p className="mt-1 text-xs text-muted">{t('trafficHint')}</p></div><Badge tone="demo">{t('mock')}</Badge></div>
              <div className="mt-5">
                <svg viewBox="0 0 736 142" role="img" aria-label={t('trafficTitle')} className="admin-chart">
                  {[24, 54, 84, 114].map((y) => <line key={y} x1="0" x2="736" y1={y} y2={y} className="admin-chart-grid" />)}
                  <polygon points={chartArea} className="admin-chart-area" />
                  <polyline points={chartPoints} className="admin-chart-line" />
                </svg>
                <div className="mt-2 flex justify-between text-[11px] text-muted"><span>00:00</span><span>04:00</span><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span><span>Agora</span></div>
              </div>
            </article>
            <article className="admin-panel p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{t('recentEvents')}</h2><button type="button" onClick={() => setAba('events')} className="text-xs font-semibold text-brand-strong">{t('viewAll')} →</button></div>
              <div className="mt-4 space-y-3">
                {EVENTS.slice(0, 3).map((evento) => <button key={evento.id} type="button" onClick={(event) => abrirOcorrencia(evento, event.currentTarget)} className="admin-event-row w-full text-left"><span className={'admin-event-mark mark-' + evento.severity} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{textoEvento(evento, 'Title')}</span><span className="mt-1 block text-xs text-muted">{evento.ip} · {evento.time}</span></span>{severidade(evento.severity)}</button>)}
              </div>
            </article>
          </section>
          <section className="grid gap-4 lg:grid-cols-2">
            <article className="admin-panel p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{t('topSources')}</h2><button type="button" className="text-xs font-semibold text-brand-strong" onClick={() => setAba('traffic')}>{t('viewAll')} →</button></div>
              <div className="mt-4 space-y-4">{IP_ROWS.map((item) => <div key={item.ip} className="flex items-center gap-3"><span className="admin-ip-icon"><Icon name="traffic" size={16} /></span><div className="min-w-0 flex-1"><p className="font-mono text-sm">{item.ip}</p><p className="truncate text-xs text-muted">{item.route}</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums">{numero(item.requests)}</p><p className="text-[11px] text-muted">{t('requestsShort')}</p></div></div>)}</div>
            </article>
            <article className="admin-panel p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{t('integrityTitle')}</h2><button type="button" className="text-xs font-semibold text-brand-strong" onClick={() => setAba('integrity')}>{t('viewAll')} →</button></div>
              <div className="mt-4 grid grid-cols-2 gap-3">{[['pipeline', 'CI'], ['code', 'SAST'], ['dependencies', 'SCA'], ['secrets', 'Secrets']].map(([key, short]) => <div key={key} className="rounded-xl border border-line p-3"><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{short}</span><span className="admin-status-pip" /></div><p className="mt-2 text-xs text-muted">{t('notConnected')}</p></div>)}</div>
            </article>
          </section>
        </div>
      )}

      {aba !== 'traffic' && <div id="admin-panel-traffic" role="tabpanel" aria-labelledby="admin-tab-traffic" hidden />}
      {aba === 'traffic' && (
        <section id="admin-panel-traffic" role="tabpanel" aria-labelledby="admin-tab-traffic" tabIndex={0} className="space-y-5 reveal">
          {cabecalhoSecao(t('trafficTitle'), t('trafficHint'))}
          <div className="admin-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5"><div><h2 className="font-semibold">{t('topSources')}</h2><p className="mt-1 text-xs text-muted">{t('syntheticNote')}</p></div><Badge tone="warning">{t('pending')}</Badge></div>
            <div className="overflow-x-auto"><table className="admin-table"><thead><tr><th>{t('source')}</th><th>{t('requestsShort')}</th><th>{t('endpoint')}</th><th>{t('lastSeen')}</th><th>{t('severity')}</th><th>{t('action')}</th></tr></thead><tbody>{IP_ROWS.map((item) => <tr key={item.ip}><td><span className="font-mono text-sm">{item.ip}</span><span className="mt-1 block text-[11px] text-muted">{t('syntheticIp')} · {item.country}</span></td><td className="font-semibold tabular-nums">{numero(item.requests)}</td><td className="font-mono text-xs">{item.route}</td><td>{t(item.seen)}</td><td>{severidade(item.level)}</td><td><button type="button" className="btn btn-ghost min-h-9 px-3 text-xs" onClick={(event) => abrirOcorrencia(EVENTS.find((itemEvent) => itemEvent.ip === item.ip) ?? EVENTS[0], event.currentTarget)}>{t('inspect')}</button></td></tr>)}</tbody></table></div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <article className="admin-panel p-5"><div className="flex items-center gap-2"><Icon name="shield" /><h3 className="font-semibold">{t('response')}</h3></div><p className="mt-2 text-sm leading-relaxed text-muted">{t('responseHint')}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled className="btn btn-danger" title={t('noBlock')}>{t('block')}</button><button type="button" disabled className="btn btn-ghost">{t('pending')}</button></div></article>
            <article className="admin-panel p-5"><h3 className="font-semibold">{t('blockTitle')}</h3><p className="mt-2 text-sm leading-relaxed text-muted">{t('blockText')}</p><Badge tone="warning">{t('pending')}</Badge></article>
          </div>
        </section>
      )}

      {aba !== 'events' && <div id="admin-panel-events" role="tabpanel" aria-labelledby="admin-tab-events" hidden />}
      {aba === 'events' && (
        <section id="admin-panel-events" role="tabpanel" aria-labelledby="admin-tab-events" tabIndex={0} className="space-y-5 reveal">
          {cabecalhoSecao(t('recentEvents'), t('detailPending'))}
          <div className="admin-panel space-y-4 p-4 sm:p-5">
            <div className="grid gap-3 md:grid-cols-[1fr_auto]"><input className="input" type="search" aria-label={t('search')} value={busca} onChange={(event) => setBusca(event.target.value)} placeholder={t('search')} /><div className="flex flex-wrap gap-2">{['all', 'critical', 'high', 'medium', 'low'].map((value) => <button key={value} type="button" onClick={() => setFiltro(value)} aria-pressed={filtro === value} className={'btn min-h-10 px-3 text-xs ' + (filtro === value ? 'btn-primary' : 'btn-ghost')}>{value === 'all' ? t('all') : t(value)}</button>)}</div></div>
            <div className="divide-y divide-line">{eventosVisiveis.map((evento) => <button key={evento.id} type="button" onClick={(event) => abrirOcorrencia(evento, event.currentTarget)} className="admin-event-row w-full py-4 text-left"><span className={'admin-event-mark mark-' + evento.severity} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold">{textoEvento(evento, 'Title')}</span>{severidade(evento.severity)}</span><span className="mt-1 block truncate text-xs text-muted">{evento.ip} · {evento.route} · {formatarContagem(evento)}</span></span><span className="hidden text-xs text-muted sm:block">{evento.time}</span>{estado(evento.status)}</button>)}</div>
            {eventosVisiveis.length === 0 && <p className="py-8 text-center text-sm text-muted">{t('noEvents')}</p>}
          </div>
        </section>
      )}

      {aba !== 'apis' && <div id="admin-panel-apis" role="tabpanel" aria-labelledby="admin-tab-apis" hidden />}
      {aba === 'apis' && (
        <section id="admin-panel-apis" role="tabpanel" aria-labelledby="admin-tab-apis" tabIndex={0} className="space-y-5 reveal">
          {cabecalhoSecao(t('apisTitle'), t('apisHint'))}
          <div className="admin-panel overflow-hidden"><div className="flex items-center justify-between border-b border-line p-5"><div><h2 className="font-semibold">{t('apisTitle')}</h2><p className="mt-1 text-xs text-muted">{t('apiPending')}</p></div><Badge tone="demo">{t('mock')}</Badge></div><div className="overflow-x-auto"><table className="admin-table"><thead><tr><th>{t('method')}</th><th>{t('endpoint')}</th><th>{t('requestsShort')}</th><th>{t('latency')}</th><th>{t('errorRate')}</th><th>{t('health')}</th></tr></thead><tbody>{API_ROWS.map((api) => <tr key={api.route}><td><Badge tone={api.method === 'GET' ? 'info' : 'neutral'}>{api.method}</Badge></td><td className="font-mono text-xs">{api.route}</td><td className="tabular-nums">{compacto(api.volume)}</td><td className="tabular-nums">{numero(api.latency)} ms</td><td className="tabular-nums">{percentual(api.errors / 100)}</td><td><Badge tone={api.health === 'healthy' ? 'success' : 'warning'}>{api.health === 'healthy' ? t('statusHealthy') : t('statusWarn')}</Badge></td></tr>)}</tbody></table></div></div>
          <div className="admin-panel flex flex-wrap items-center gap-3 p-5"><span className="admin-metric-icon"><Icon name="pulse" /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{t('apiAvailability')}</p><p className="text-xs text-muted">{t('apiPending')}</p></div><button type="button" disabled className="btn btn-ghost">{t('refresh')}</button></div>
          <article className="admin-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{t('saturation')}</h2><p className="mt-1 text-xs text-muted">{t('capacityNote')}</p></div><Badge tone="demo">{t('mock')}</Badge></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">{SATURATION_ROWS.map((item) => <div key={item.key}><div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="text-muted">{t(item.key)}</span><strong className="tabular-nums">{item.value}%</strong></div><div className="admin-saturation-track"><div className="admin-saturation-fill" style={{ width: item.value + '%' }} /></div></div>)}</div>
          </article>
        </section>
      )}

      {aba !== 'users' && <div id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users" hidden />}
      {aba === 'users' && (
        <section id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users" tabIndex={0} className="space-y-5 reveal">
          {cabecalhoSecao(t('usersTitle'), t('usersHint'))}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label={t('totalAccounts')} value={numero(2846)} delta={'+' + percentual(0.061)} icon="users" />
            <Metric label={t('activeUsers')} value={numero(1284)} delta={'+' + percentual(0.082)} icon="pulse" />
            <Metric label={t('activeSessions')} value={numero(936)} delta="24h" icon="clock" />
            <Metric label={t('mfa')} value={percentual(0.684)} delta="MFA" icon="lock" tone="success" />
          </div>
          <div className="admin-panel p-5 sm:p-6"><h2 className="font-semibold">{t('newAccounts')}</h2><div className="mt-5 flex h-32 items-end gap-2">{[34, 48, 40, 62, 55, 72, 86].map((value, index) => <div key={index} className="flex flex-1 flex-col items-center gap-2"><div className="admin-mini-bar w-full" style={{ height: value + '%' }} /><span className="text-[10px] text-muted">{diasSemana[preferencias.idioma]?.[index] ?? diasSemana.ptBR[index]}</span></div>)}</div></div>
          <div className="admin-privacy-note"><span className="admin-privacy-icon"><Icon name="lock" /></span><div><p className="text-sm font-semibold">{t('privacy')}</p><p className="mt-1 text-xs leading-relaxed">{t('privacyText')}</p></div></div>
        </section>
      )}

      {aba !== 'integrity' && <div id="admin-panel-integrity" role="tabpanel" aria-labelledby="admin-tab-integrity" hidden />}
      {aba === 'integrity' && (
        <section id="admin-panel-integrity" role="tabpanel" aria-labelledby="admin-tab-integrity" tabIndex={0} className="space-y-5 reveal">
          {cabecalhoSecao(t('integrityTitle'), t('integrityHint'))}
          <div className="grid gap-3 md:grid-cols-2">
            {[['pipeline', 'CI', 'GitHub Actions'], ['code', 'SAST', 'CodeQL / análise estática'], ['dependencies', 'SCA', 'Dependências e advisories'], ['secrets', 'Secrets', 'Secret scanning']].map(([key, short, description]) => <article key={key} className="admin-panel p-5"><div className="flex items-start justify-between gap-3"><span className="admin-metric-icon"><Icon name="integrity" /></span><Badge tone="warning">{t('notConnected')}</Badge></div><h3 className="mt-4 font-semibold">{t(key)}</h3><p className="mt-1 text-xs text-muted">{description}</p><p className="mt-4 rounded-lg bg-surface-2 p-3 text-xs text-muted">{t('scanPending')}</p></article>)}
          </div>
          <article className="admin-panel p-5 sm:p-6"><h2 className="font-semibold">{t('thresholds')}</h2><p className="mt-1 text-sm text-muted">{t('thresholdText')}</p><div className="mt-4 grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-line p-4"><p className="text-xs text-muted">{t('thresholdAuth')}</p><p className="mt-1 text-lg font-semibold">10 req / min</p></div><div className="rounded-xl border border-line p-4"><p className="text-xs text-muted">{t('threshold5xx')}</p><p className="mt-1 text-lg font-semibold">5% / 5 min</p></div><div className="rounded-xl border border-line p-4"><p className="text-xs text-muted">{t('thresholdLogin')}</p><p className="mt-1 text-lg font-semibold">8 / 10 min</p></div></div></article>
        </section>
      )}

      {aba !== 'audit' && <div id="admin-panel-audit" role="tabpanel" aria-labelledby="admin-tab-audit" hidden />}
      {aba === 'audit' && (
        <section id="admin-panel-audit" role="tabpanel" aria-labelledby="admin-tab-audit" tabIndex={0} className="space-y-5 reveal">
          {cabecalhoSecao(t('auditTitle'), t('auditHint'))}
          <div className="admin-panel overflow-hidden"><div className="overflow-x-auto"><table className="admin-table"><thead><tr><th>{t('time')}</th><th>{t('actor')}</th><th>{t('change')}</th><th>{t('target')}</th><th>{t('result')}</th></tr></thead><tbody>{AUDIT_ROWS.map((row) => <tr key={row.time}><td className="font-mono text-xs">{row.time}</td><td className="text-xs">{t(row.actor)}</td><td className="text-sm">{t(row.action)}</td><td className="font-mono text-xs">{row.target}</td><td><Badge tone="success">{t(row.result)}</Badge></td></tr>)}</tbody></table></div></div>
          <div className="admin-privacy-note"><span className="admin-privacy-icon"><Icon name="shield" /></span><div><p className="text-sm font-semibold">{t('auditTitle')}</p><p className="mt-1 text-xs leading-relaxed">{t('auditHint')}</p></div></div>
        </section>
      )}

      {selecionado && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) fecharOcorrencia() }}>
          <section ref={(element) => { modalRef.current = element }} role="dialog" aria-modal="true" aria-labelledby="admin-event-title" className="admin-modal">
            <div className="flex items-start justify-between gap-4"><div><p className="eyebrow">{selecionado.id} · {selecionado.time}</p><h2 id="admin-event-title" className="mt-2 text-xl">{t('details')}</h2></div><button type="button" ref={botaoFecharRef} className="btn btn-ghost min-h-10 px-3" onClick={fecharOcorrencia}>{t('close')} ×</button></div>
            <div className="mt-5 flex flex-wrap items-center gap-2"><Badge tone={selecionado.severity}>{t(selecionado.severity)}</Badge>{estado(selecionado.status)}</div>
            <p className="mt-4 text-base font-semibold">{textoEvento(selecionado, 'Title')}</p><p className="mt-2 text-sm leading-relaxed text-muted">{textoEvento(selecionado, 'Detail')}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">{t('source')}</p><p className="mt-1 font-mono text-sm">{selecionado.ip}</p><p className="mt-1 text-[11px] text-muted">{t('syntheticIp')}</p></div>
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">{t('endpoint')}</p><p className="mt-1 break-all font-mono text-sm">{selecionado.method} {selecionado.route}</p><p className="mt-1 text-[11px] text-muted">{t('httpStatus')}: {selecionado.httpStatus}</p></div>
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">{t('requestsShort')}</p><p className="mt-1 text-sm font-semibold">{formatarContagem(selecionado)}</p></div>
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">{t('requestId')}</p><p className="mt-1 break-all font-mono text-sm">{selecionado.requestId}</p><p className="mt-1 break-all text-[11px] text-muted">{selecionado.traceId}</p></div>
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">{t('service')}</p><p className="mt-1 text-sm font-semibold">{selecionado.service}</p></div>
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">{t('signal')}</p><p className="mt-1 text-sm font-semibold">{textoEvento(selecionado, 'Signal')}</p></div>
            </div>
            <div className="mt-5 rounded-xl border border-line p-4"><p className="text-sm font-semibold">{t('evidence')}</p><p className="mt-2 text-xs leading-relaxed text-muted">{t('detailPending')}</p><p className="mt-3 text-xs font-semibold text-muted">{t('timeline')}</p><div className="mt-2 flex items-center gap-2 text-xs text-muted"><span className="admin-timeline-dot" />{selecionado.time} · {textoEvento(selecionado, 'Title')}</div></div>
            <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" disabled className="btn btn-danger" title={t('noBlock')}>{t('block')}</button><button type="button" className="btn btn-primary" onClick={fecharOcorrencia}>{t('close')}</button></div>
          </section>
        </div>
      )}
    </main>
  )
}

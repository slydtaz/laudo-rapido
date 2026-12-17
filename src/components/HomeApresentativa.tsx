import Link from 'next/link'

import Icon, { type IconName } from '@/components/Icon'
import MarcaLaudo from '@/components/MarcaLaudo'
import { ptBR } from '@/lib/i18n/textos/ptbr'
import { CATALOGO_PLANOS } from '@/lib/saas/planos'

type Item = {
  icone: IconName
  titulo: string
  texto: string
  /** Card em destaque: ocupa duas colunas e duas linhas na grade grande. */
  destaque?: boolean
  /** Etiquetas curtas do card em destaque. */
  etiquetas?: string[]
}

type Prova = {
  icone: IconName
  texto: string
}

type PlanoVitrine = {
  id: string
  nome: string
  preco: string
  periodo?: string
  descricao: string
  itens: string[]
  destaque?: boolean
  /** Nesta versão só o plano gratuito está liberado para uso. */
  disponivel: boolean
}

/** Recursos: o conjunto de telas que o técnico usa no dia a dia. */
const RECURSOS: Item[] = [
  {
    icone: 'file-text',
    titulo: 'Laudo em PDF',
    texto:
      'Gere o PDF com observações, fotos e assinatura para entregar ao cliente.',
    destaque: true,
    etiquetas: ['Observações', 'Fotos', 'Assinatura'],
  },
  {
    icone: 'camera',
    titulo: 'Fotos do serviço',
    texto:
      'Anexe as fotos do local e do equipamento antes de finalizar o laudo.',
  },
  {
    icone: 'pencil',
    titulo: 'Assinatura na tela',
    texto:
      'A assinatura do cliente é desenhada na tela do aparelho e entra no PDF.',
  },
  {
    icone: 'search',
    titulo: 'Busca e filtros',
    texto:
      'Encontre visitas por cliente, tipo ou observações e guarde cada uma em uma pasta.',
  },
  {
    icone: 'history',
    titulo: 'Versões e comentários',
    texto:
      'Acompanhe o histórico de versões do laudo e converse com a equipe sobre cada visita.',
  },
  {
    icone: 'paperclip',
    titulo: 'Compartilhamento por permissão',
    texto:
      'Compartilhe o laudo com os membros da organização conforme o papel de cada um.',
  },
]

/** Como funciona: o caminho do técnico, da visita ao laudo entregue. */
const PASSOS: Item[] = [
  {
    icone: 'file-check',
    titulo: 'Registre a visita',
    texto:
      'Informe cliente, tipo de visita e observações. O registro já fica salvo no aparelho.',
  },
  {
    icone: 'camera',
    titulo: 'Fotografe e colha a assinatura',
    texto:
      'Anexe as fotos do serviço e peça a assinatura do cliente na tela do aparelho.',
  },
  {
    icone: 'refresh-cw',
    titulo: 'Sincronize e gere o PDF',
    texto:
      'O registro, as fotos e a assinatura ficam no aparelho mesmo sem sinal. Quando a conexão volta, a fila envia tudo e o PDF fica pronto.',
  },
  {
    icone: 'users',
    titulo: 'Organize e compartilhe',
    texto:
      'Archive em pastas, comente, versione e compartilhe com quem tem permissão na organização.',
  },
]

/** Provas resumidas do topo: fatos que a própria página detalha mais abaixo. */
const PROVAS: Prova[] = [
  { icone: 'wifi-off', texto: 'Funciona sem internet' },
  { icone: 'user-plus', texto: 'Cadastro gratuito' },
  { icone: 'globe-2', texto: 'Roda no navegador' },
]

/** Vitrine de planos: derivada do catálogo do app para não divergir dos preços e itens. */
function planosDaVitrine(billingAtivo: boolean): PlanoVitrine[] {
  return CATALOGO_PLANOS.map((plano) => ({
    id: plano.id,
    nome: ptBR[plano.nome],
    preco: ptBR[plano.preco],
    periodo: plano.semPeriodo ? undefined : ptBR.planoPorMes,
    descricao: ptBR[plano.dica],
    itens: ptBR[plano.itens].split(';').filter(Boolean),
    destaque: plano.destaque,
    disponivel:
      plano.id === 'gratuito' ||
      (billingAtivo && (plano.id === 'pro' || plano.id === 'equipe')),
  }))
}

/** Privacidade: só afirmações que o app e os documentos legais sustentam. */
const PRIVACIDADE: Item[] = [
  {
    icone: 'lock-keyhole',
    titulo: 'Sessão protegida',
    texto:
      'O acesso exige login e cada consulta é validada no servidor para a sua conta.',
  },
  {
    icone: 'users',
    titulo: 'Isolamento por organização',
    texto:
      'Cada organização tem seus próprios laudos, membros e papéis. Quem não tem permissão não vê o laudo.',
  },
  {
    icone: 'download',
    titulo: 'Exportação e exclusão',
    texto:
      'Em Minha conta > Excluir conta, você exporta seus dados e registra um pedido de exclusão.',
  },
  {
    icone: 'shield-check',
    titulo: 'Documentos e contato',
    texto:
      'Privacidade, termos e cookies ficam publicados para leitura. Dúvidas podem ser enviadas ao contato oficial.',
  },
]

const FAQ: Array<{ pergunta: string; resposta: string }> = [
  {
    pergunta: 'Funciona sem internet?',
    resposta:
      'Sim. O preenchimento do laudo, as fotos e a assinatura funcionam no próprio aparelho. A fila de sincronização guarda o que está pendente e envia assim que a conexão voltar.',
  },
  {
    pergunta: 'Preciso instalar alguma coisa?',
    resposta:
      'Não. O app roda no navegador, no celular ou no computador, e pode ser adicionado à tela inicial do celular como aplicativo.',
  },
  {
    pergunta: 'Como eu entro?',
    resposta:
      'Crie sua conta gratuitamente na página de cadastro, ou entre com Google ou GitHub. Se você recebeu um código de convite de uma organização, use a página de convite.',
  },
  {
    pergunta: 'Quais são os limites do plano Gratuito?',
    resposta:
      'O plano Gratuito permite criar até 2 laudos por dia por organização, usando somente os modelos prontos. Laudos, PDFs e links já criados continuam acessíveis; os modelos personalizados ficam para os planos pagos.',
  },
  {
    pergunta: 'Os planos são cobrados?',
    resposta:
      'Os planos pagos estão em preparação e serão adicionados em breve. Nesta versão, nenhuma cobrança é feita e os valores exibidos são apenas de referência.',
  },
  {
    pergunta: 'Onde ficam meus dados?',
    resposta:
      'Durante o preenchimento ficam no aparelho. Ao sincronizar, ficam vinculados à organização da sua conta. Em Minha conta > Excluir conta você exporta seus dados ou registra um pedido de exclusão.',
  },
  {
    pergunta: 'E se eu ficar sem sinal no meio da visita?',
    resposta:
      'O que já foi preenchido continua salvo no aparelho, incluindo fotos e assinatura. Quando a rede volta, a fila sincroniza tudo.',
  },
]

/**
 * Homepage pública do LaudoRápido.
 *
 * É uma vitrine estática de produto, desenhada como um dossiê de campo:
 * seções numeradas, ficha do laudo no topo e rótulos técnicos. Não busca
 * dados, não pede sessão e não promete cobrança. O cadastro é gratuito e
 * também há entrada por login e por código de convite de organização. Todo o
 * movimento é feito em CSS, sem componentes de cliente nesta página.
 */
export default function HomeApresentativa({
  billingAtivo = false,
}: {
  billingAtivo?: boolean
}) {
  const planos = planosDaVitrine(billingAtivo)
  const faq = billingAtivo
    ? FAQ.map((item) =>
        item.pergunta === 'Os planos são cobrados?'
          ? {
              ...item,
              resposta:
                'Os planos Pro e Equipe são cobrados mensalmente via Asaas e podem ser cancelados quando você quiser. O plano Gratuito continua sem cobrança; o Enterprise é sob consulta.',
            }
          : item,
      )
    : FAQ

  return (
    <div className="lp-page" id="topo" lang="pt-BR">
      <header className="lp-header">
        <div className="lp-shell lp-header-inner">
          <a className="lp-brand" href="#topo" aria-label="LaudoRápido — início">
            <span className="lp-brand-mark" aria-hidden="true">
              <MarcaLaudo size={22} />
            </span>
            <span className="lp-brand-copy">
              <strong>LaudoRápido</strong>
              <small>Laudos de visita técnica</small>
            </span>
          </a>

          <nav className="lp-nav" aria-label="Seções da página">
            <a className="lp-nav-link" href="#recursos">Recursos</a>
            <a className="lp-nav-link" href="#como-funciona">Como funciona</a>
            <a className="lp-nav-link" href="#planos">Planos</a>
            <a className="lp-nav-link" href="#privacidade">Privacidade</a>
            <a className="lp-nav-link" href="#duvidas">Dúvidas</a>
          </nav>

          <Link href="/login" className="btn btn-primary lp-header-cta">
            Entrar
          </Link>
        </div>
      </header>

      <main className="lp-main">
        <section className="lp-hero" aria-labelledby="lp-hero-title">
          <div className="lp-aurora" aria-hidden="true">
            <span className="lp-aurora-blob is-a" />
            <span className="lp-aurora-blob is-b" />
          </div>
          <div className="lp-grid-lines" aria-hidden="true" />

          <div className="lp-shell lp-hero-grid">
            <div className="lp-hero-copy">
              <p className="lp-badge">
                <span className="lp-badge-dot" aria-hidden="true" />
                Laudos de visita técnica
              </p>

              <h1 id="lp-hero-title" className="lp-hero-title">
                Laudo de visita técnica pronto,{' '}
                <span className="lp-hero-accent">mesmo sem internet</span>.
              </h1>

              <p className="lp-hero-text">
                Registre cliente, tipo de visita e observações, anexe as fotos e
                colha a assinatura do cliente na tela. O LaudoRápido transforma
                tudo em PDF e sincroniza quando a conexão voltar — com histórico,
                pastas e compartilhamento por permissão.
              </p>

              <div className="lp-hero-actions">
                <Link href="/registro" className="btn btn-primary lp-btn-lg">
                  Criar conta grátis
                  <Icon name="arrow-right" size={17} />
                </Link>
                <Link href="/login" className="btn btn-soft lp-btn-lg">
                  Entrar
                </Link>
                <a href="#planos" className="btn btn-ghost lp-btn-lg">
                  Ver planos
                </a>
              </div>

              <ul className="lp-proof" role="list">
                {PROVAS.map((prova) => (
                  <li className="lp-proof-item" key={prova.texto}>
                    <Icon name={prova.icone} size={15} />
                    <span>{prova.texto}</span>
                  </li>
                ))}
              </ul>

              <p className="lp-hero-note">
                <Icon name="info" size={15} />
                <span>
                  O cadastro é gratuito e leva menos de um minuto. Recebeu um
                  código de convite?{' '}
                  <Link href="/convite/codigo" className="lp-inline-link">
                    Usar código de convite
                  </Link>
                  .
                </span>
              </p>
            </div>

            {/* Ficha decorativa do laudo: nenhuma informação real é exposta aqui. */}
            <div className="lp-hero-visual" aria-hidden="true">
              <div className="lp-mock">
                <span className="lp-mock-clip" />

                <div className="lp-mock-window">
                  <div className="lp-mock-bar">
                    <span />
                    <span />
                    <span />
                    <small>LaudoRápido · Visita técnica</small>
                  </div>
                  <div className="lp-mock-body">
                    <div className="lp-mock-head">
                      <div className="lp-mock-head-copy">
                        <span className="lp-mock-label">Laudo de visita</span>
                        <strong>Manutenção preventiva</strong>
                      </div>
                      <span className="lp-mock-status">
                        <Icon name="check-circle" size={13} />
                        Sincronizado
                      </span>
                    </div>

                    <div className="lp-mock-meta">
                      <span>
                        <small>Cliente</small>
                        <strong>Unidade Centro</strong>
                      </span>
                      <span>
                        <small>Registro</small>
                        <strong>Hoje · 14:32</strong>
                      </span>
                    </div>

                    <div className="lp-mock-photos">
                      <div className="lp-mock-photo">
                        <Icon name="camera" size={17} />
                        <span>Equipamento</span>
                      </div>
                      <div className="lp-mock-photo">
                        <Icon name="camera" size={17} />
                        <span>Instalação</span>
                      </div>
                    </div>

                    <div className="lp-mock-lines">
                      <span />
                      <span />
                      <span />
                    </div>

                    <div className="lp-mock-sign">
                      <span className="lp-mock-label">Assinatura do cliente</span>
                      <svg
                        className="lp-mock-signature"
                        viewBox="0 0 170 46"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M8 34c9-17 15-23 19-19s-5 19 2 19 13-13 18-21 4 21 10 21 12-9 16-17 8 15 14 15 13-7 17-13 7 11 12 11 12-5 16-11" />
                        <path d="M10 42h148" strokeWidth="1.4" opacity=".45" />
                      </svg>
                    </div>

                    <div className="lp-mock-queue">
                      <div className="lp-mock-queue-head">
                        <span className="lp-mock-label">Fila de sincronização</span>
                        <small>Enviado</small>
                      </div>
                      <span className="lp-mock-bar-track">
                        <span />
                      </span>
                    </div>

                    <div className="lp-mock-foot">
                      <span className="lp-mock-chip">
                        <Icon name="wifi-off" size={13} />
                        Salvo no aparelho
                      </span>
                      <span className="lp-mock-chip">
                        <Icon name="file-text" size={13} />
                        PDF pronto
                      </span>
                    </div>
                  </div>
                </div>

                <span className="lp-float is-offline">
                  <Icon name="wifi-off" size={14} />
                  Funciona sem sinal
                </span>
                <span className="lp-float is-pdf">
                  <Icon name="check-circle" size={14} />
                  Assinatura coletada
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-section" id="recursos" aria-labelledby="lp-recursos-title">
          <div className="lp-shell">
            <header className="lp-section-head">
              <p className="lp-eyebrow">
                <span className="lp-eyebrow-num" aria-hidden="true">01</span>
                Recursos
              </p>
              <h2 id="lp-recursos-title" className="lp-section-title">
                Tudo o que o técnico precisa para fechar a visita
              </h2>
              <p className="lp-section-text">
                O app foi desenhado para a rua: registrar, fotografar, assinar e
                entregar sem depender de sinal.
              </p>
            </header>

            <div className="lp-grid">
              {RECURSOS.map((item, indice) => (
                <article
                  className={item.destaque ? 'lp-card is-destaque' : 'lp-card'}
                  key={item.titulo}
                >
                  <span className="lp-card-num" aria-hidden="true">
                    {String(indice + 1).padStart(2, '0')}
                  </span>
                  <span className="lp-card-icon">
                    <Icon name={item.icone} size={20} />
                  </span>
                  <h3 className="lp-card-title">{item.titulo}</h3>
                  <p className="lp-card-text">{item.texto}</p>

                  {item.destaque && item.etiquetas && (
                    <>
                      <ul className="lp-card-tags" role="list">
                        {item.etiquetas.map((etiqueta) => (
                          <li key={etiqueta}>{etiqueta}</li>
                        ))}
                      </ul>
                      {/* Prévia decorativa do PDF: nenhuma informação real. */}
                      <span className="lp-card-preview" aria-hidden="true">
                        <span className="lp-card-preview-head">
                          <span />
                          <span />
                        </span>
                        <span className="lp-card-preview-photos">
                          <span />
                          <span />
                        </span>
                        <span className="lp-card-preview-lines">
                          <span />
                          <span />
                          <span />
                        </span>
                      </span>
                    </>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          className="lp-section lp-section-alt"
          id="como-funciona"
          aria-labelledby="lp-passos-title"
        >
          <div className="lp-shell lp-steps-layout">
            <header className="lp-section-head lp-steps-head">
              <p className="lp-eyebrow">
                <span className="lp-eyebrow-num" aria-hidden="true">02</span>
                Como funciona
              </p>
              <h2 id="lp-passos-title" className="lp-section-title">
                Da visita à entrega em quatro passos
              </h2>
              <p className="lp-section-text">
                O mesmo caminho vale com sinal ou sem sinal: o aparelho guarda tudo e
                a sincronização acontece no final.
              </p>
            </header>

            <ol className="lp-steps" role="list">
              {PASSOS.map((passo, indice) => (
                <li className="lp-step" key={passo.titulo}>
                  <div className="lp-step-top">
                    <span className="lp-step-index" aria-hidden="true">
                      {indice + 1}
                    </span>
                    <span className="lp-step-icon">
                      <Icon name={passo.icone} size={19} />
                    </span>
                  </div>
                  <div className="lp-step-body">
                    <h3 className="lp-step-title">{passo.titulo}</h3>
                    <p className="lp-step-text">{passo.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section" id="planos" aria-labelledby="lp-planos-title">
          <div className="lp-shell">
            <header className="lp-section-head">
              <p className="lp-eyebrow">
                <span className="lp-eyebrow-num" aria-hidden="true">03</span>
                Planos
              </p>
              <h2 id="lp-planos-title" className="lp-section-title">
                Escolha o plano que combina com o seu serviço
              </h2>
              <p className="lp-section-text">
                {billingAtivo
                  ? 'O plano Gratuito está disponível e os planos Pro e Equipe podem ser contratados.'
                  : 'O plano Gratuito já está disponível. Os planos pagos estão em preparação e serão adicionados em breve.'}
              </p>
            </header>

            <p className="lp-note" role="note">
              <span aria-hidden="true">
                <Icon name="info" size={17} />
              </span>
              <span>
                {billingAtivo
                  ? 'Planos Pro e Equipe disponíveis para contratação. Enterprise sob consulta.'
                  : 'Apenas o plano Gratuito está disponível por enquanto. Estamos trabalhando nos planos pagos — volte em breve.'}
              </span>
            </p>

            <div className="lp-plans">
              {planos.map((plano) => (
                <article
                  className={
                    plano.destaque ? 'lp-plan is-featured' : 'lp-plan'
                  }
                  key={plano.nome}
                >
                  {plano.destaque && <span className="lp-plan-ribbon">Destaque</span>}
                  <p
                    className={
                      plano.disponivel ? 'lp-plan-status is-live' : 'lp-plan-status'
                    }
                  >
                    {plano.disponivel ? 'Disponível agora' : 'Em breve'}
                  </p>
                  <h3 className="lp-plan-name">{plano.nome}</h3>
                  <p className="lp-plan-desc">{plano.descricao}</p>
                  {!plano.disponivel && (
                    <p className="lp-plan-ref">Valor de referência · indisponível hoje</p>
                  )}
                  <p className="lp-plan-price">
                    <strong>{plano.preco}</strong>
                    {plano.periodo && <span>{plano.periodo}</span>}
                  </p>
                  <ul className="lp-plan-list" role="list">
                    {plano.itens.map((item) => (
                      <li key={item}>
                        <span aria-hidden="true">
                          <Icon name="check" size={12} />
                        </span>
                        {item}
                      </li>
                    ))}
                  </ul>
                  {plano.disponivel && plano.id === 'gratuito' ? (
                    <Link href="/registro" className="btn btn-soft lp-plan-cta">
                      Começar grátis
                    </Link>
                  ) : plano.disponivel ? (
                    <Link
                      href="/login?next=%2Fplanos"
                      className="btn btn-soft lp-plan-cta"
                    >
                      Assinar {plano.nome}
                    </Link>
                  ) : (
                    <span
                      className="btn btn-soft lp-plan-cta lp-plan-cta-indisponivel"
                      aria-disabled="true"
                    >
                      Indisponível para contratação
                    </span>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          className="lp-section lp-section-alt"
          id="privacidade"
          aria-labelledby="lp-privacidade-title"
        >
          <div className="lp-shell">
            <header className="lp-section-head">
              <p className="lp-eyebrow">
                <span className="lp-eyebrow-num" aria-hidden="true">04</span>
                Privacidade e LGPD
              </p>
              <h2 id="lp-privacidade-title" className="lp-section-title">
                Seus dados de visita são tratados com cuidado
              </h2>
              <p className="lp-section-text">
                O app segue a LGPD, mantém os documentos legais publicados e oferece
                canais para você exercer os direitos previstos em lei.
              </p>
            </header>

            <div className="lp-privacy-panel">
              <div className="lp-privacy-grid">
                {PRIVACIDADE.map((item) => (
                  <article className="lp-privacy-item" key={item.titulo}>
                    <span className="lp-privacy-icon">
                      <Icon name={item.icone} size={19} />
                    </span>
                    <div>
                      <h3 className="lp-privacy-title">{item.titulo}</h3>
                      <p className="lp-privacy-text">{item.texto}</p>
                    </div>
                  </article>
                ))}
              </div>

              <div className="lp-privacy-links">
                <Link href="/documentos?doc=privacidade" className="btn btn-ghost lp-btn-md">
                  <Icon name="shield-check" size={16} />
                  Ler a política de privacidade
                </Link>
                <Link href="/documentos?doc=termos" className="btn btn-ghost lp-btn-md">
                  Termos de Uso
                </Link>
                <Link href="/documentos?doc=cookies" className="btn btn-ghost lp-btn-md">
                  Cookies
                </Link>
                <a href="mailto:macedoartur1250@gmail.com" className="lp-contact">
                  <Icon name="message-square" size={16} />
                  Contato: macedoartur1250@gmail.com
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-section" id="duvidas" aria-labelledby="lp-duvidas-title">
          <div className="lp-shell lp-faq-grid">
            <header className="lp-section-head lp-faq-head">
              <p className="lp-eyebrow">
                <span className="lp-eyebrow-num" aria-hidden="true">05</span>
                Dúvidas
              </p>
              <h2 id="lp-duvidas-title" className="lp-section-title">
                Perguntas frequentes
              </h2>
              <p className="lp-section-text">
                As respostas mais comuns sobre o funcionamento do app e sobre os
                planos.
              </p>
            </header>

            <div className="lp-faq">
              {faq.map((item) => (
                <details className="lp-faq-item" key={item.pergunta}>
                  <summary>
                    <Icon name="plus" size={16} className="lp-faq-marker" />
                    <span>{item.pergunta}</span>
                  </summary>
                  <p>{item.resposta}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-cta-section" aria-labelledby="lp-cta-title">
          <div className="lp-shell">
            <div className="lp-cta">
              <span className="lp-cta-grid" aria-hidden="true" />
              <div className="lp-cta-copy">
                <p className="lp-cta-kicker">LaudoRápido</p>
                <h2 id="lp-cta-title" className="lp-cta-title">
                  Registre a próxima visita mesmo sem sinal
                </h2>
                <p className="lp-cta-text">
                  Crie sua conta grátis e comece pelo laudo. Os dados ficam salvos
                  no aparelho e sincronizam depois, sem perder a assinatura nem as
                  fotos.
                </p>
                <p className="lp-cta-note">
                  O cadastro é gratuito. Você também pode entrar com Google ou GitHub.
                </p>
              </div>
              <div className="lp-cta-actions">
                <Link href="/registro" className="btn btn-primary lp-btn-lg">
                  Criar conta grátis
                  <Icon name="arrow-right" size={17} />
                </Link>
                <Link href="/login" className="btn btn-ghost lp-btn-lg lp-cta-secondary">
                  Já tenho conta
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

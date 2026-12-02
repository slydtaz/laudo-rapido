import Link from 'next/link'
import Icon from '@/components/Icon'

import { DOCUMENTOS } from '@/lib/legal/conteudo'

export default function PaginaPrivacidade() {
  const documento = DOCUMENTOS.privacidade

  return (
    <main className="legal-page">
      <header className="legal-page-heading">
        <p className="eyebrow">LaudoRápido</p>
        <h1>{documento.titulo}</h1>
        <p className="legal-effective-label">Vigência</p>
        <p className="legal-effective-date">{documento.vigencia}</p>
        <p className="legal-precedence-note">{documento.aviso}</p>
      </header>

      <nav aria-label="Documentos legais" className="legal-document-nav">
        <Link href="/privacidade" aria-current="page" className="legal-document-link is-active">
          <Icon name="shield-check" size={16} />
          <span>Privacidade</span>
        </Link>
        <Link href="/termos" className="legal-document-link">
          <Icon name="file-text" size={16} />
          <span>Termos de uso</span>
        </Link>
        <Link href="/cookies" className="legal-document-link">
          <Icon name="cookie" size={16} />
          <span>Cookies</span>
        </Link>
      </nav>

      {documento.secoes.map((secao) => (
        <section key={secao.titulo} className="legal-section-card">
          <h2>{secao.titulo}</h2>
          {secao.paragrafos.map((paragrafo) => (
            <p key={paragrafo} className="legal-section-paragraph">
              {paragrafo}
            </p>
          ))}
        </section>
      ))}

      
    </main>
  )
}

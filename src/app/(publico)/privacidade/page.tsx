import Link from 'next/link'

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
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>
          <span>Privacidade</span>
        </Link>
        <Link href="/termos" className="legal-document-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/></svg>
          <span>Termos de uso</span>
        </Link>
        <Link href="/cookies" className="legal-document-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 13a8 8 0 1 1-9-9 5 5 0 0 0 9 9Z"/><circle cx="9" cy="12" r="1"/><circle cx="13" cy="16" r="1"/><circle cx="14" cy="9" r="1"/></svg>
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

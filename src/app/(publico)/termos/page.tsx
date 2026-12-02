import Link from 'next/link'

import { DOCUMENTOS } from '@/lib/legal/conteudo'

export default function PaginaTermos() {
  const documento = DOCUMENTOS.termos

  return (
    <main className="legal-page">
      <header className="legal-page-heading">
        <p className="eyebrow">LaudoRápido</p>
        <h1>{documento.titulo}</h1>
        <p className="legal-effective-label">Vigência</p>
        <p className="legal-effective-date">{documento.vigencia}</p>
        <p className="legal-precedence-note">{documento.aviso}</p>
      </header>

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

      <nav aria-label="Documentos legais" className="legal-document-nav">
        <Link className="legal-document-link" href="/privacidade">
          Política de Privacidade
        </Link>
        <Link className="underline" href="/cookies">
          Política de Cookies
        </Link>
      </nav>
    </main>
  )
}

'use client'

import { useT } from '@/lib/i18n/useT'

export default function AnexosTecnicosPreparacao() {
  const t = useT()

  return (
    <section
      aria-labelledby="anexos-tecnicos-titulo"
      className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="grid size-12 flex-none place-items-center rounded-2xl bg-brand-soft text-brand-strong"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              width="23"
              height="23"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
              <path d="M14 3v6h6M8 13h8M8 17h5" />
              <path d="m10 9 2 2 2-2" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="eyebrow">{t('homeEyebrow')}</p>
            <h2 id="anexos-tecnicos-titulo" className="mt-1 text-lg font-semibold">
              {t('anexosTecnicosTitulo')}
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
              {t('anexosTecnicosDescricao')}
            </p>
          </div>
        </div>
        <span className="inline-flex min-h-8 flex-none items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
          {t('anexosTecnicosPreparacao')}
        </span>
      </header>

      <div className="mt-5 flex flex-col gap-3 rounded-xl border border-dashed border-line bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="grid size-10 flex-none place-items-center rounded-xl border border-line bg-surface text-muted"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 16V4m0 0L8 8m4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t('anexosTecnicosAcao')}</p>
            <p className="mt-0.5 text-xs text-muted">{t('anexosTecnicosPreparacao')}</p>
          </div>
        </div>
        <button type="button" className="btn btn-soft min-h-11 w-full sm:w-auto" disabled>
          {t('anexosTecnicosAcao')}
        </button>
      </div>

      <p role="note" className="mt-3 text-xs leading-relaxed text-muted">
        {t('anexosTecnicosNota')}
      </p>
    </section>
  )
}

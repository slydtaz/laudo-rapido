'use client'

import { useId, useState } from 'react'

import Icon from '@/components/Icon'
import { useToast } from '@/components/ToastProvider'
import { useT } from '@/lib/i18n/useT'

type DemoTipo = 'sucesso' | 'aviso' | 'info' | 'erro'

export default function AlertasDemo({ inline = false }: { inline?: boolean }) {
  const t = useT()
  const { avisar } = useToast()
  const [aberto, setAberto] = useState(false)
  const painelId = useId()
  const itens: Array<{
    tipo: DemoTipo
    titulo: string
    mensagem: string
    icone: 'check-circle' | 'info' | 'sparkles' | 'shield-check'
  }> = [
    { tipo: 'sucesso', titulo: t('demoSucessoTitulo'), mensagem: t('demoSucessoMensagem'), icone: 'check-circle' },
    { tipo: 'aviso', titulo: t('demoAvisoTitulo'), mensagem: t('demoAvisoMensagem'), icone: 'info' },
    { tipo: 'info', titulo: t('demoInfoTitulo'), mensagem: t('demoInfoMensagem'), icone: 'sparkles' },
    { tipo: 'erro', titulo: t('demoErroTitulo'), mensagem: t('demoErroMensagem'), icone: 'shield-check' },
  ]

  return (
    <div className={inline ? 'alert-demo alert-demo-inline' : 'alert-demo'}>
      <button
        type="button"
        className="alert-demo-trigger"
        aria-label={t('demoAlertas')}
        aria-expanded={aberto}
        aria-controls={painelId}
        onClick={() => setAberto((valor) => !valor)}
      >
        <Icon name="sparkles" size={15} />
        <span className="alert-demo-label">{t('demoAlertas')}</span>
        <span className="alert-demo-tag">DEMO</span>
      </button>
      {aberto && (
        <div id={painelId} className="alert-demo-panel" role="group" aria-label={t('demoAlertas')}>
          <p>{t('demoAlertas')}</p>
          {itens.map((item) => (
            <button
              key={item.tipo}
              type="button"
              className="alert-demo-option"
              data-type={item.tipo}
              onClick={() => {
                avisar(item.mensagem, item.tipo)
                setAberto(false)
              }}
            >
              <span className="alert-demo-option-icon"><Icon name={item.icone} size={15} /></span>
              <span><strong>{item.titulo}</strong><small>{item.mensagem}</small></span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

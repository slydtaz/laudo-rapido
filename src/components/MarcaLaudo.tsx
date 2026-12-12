type Props = {
  className?: string
  size?: number
}

/**
 * Marca vetorial do Laudo Rápido: prancheta com check, desenhada com
 * `currentColor`. O fundo/cores vêm dos tokens do tema, então a marca muda
 * junto com a paleta em vez de usar uma imagem fixa.
 */
export default function MarcaLaudo({ className, size = 24 }: Props) {
  return (
    <svg
      className={className ? `marca-laudo ${className}` : 'marca-laudo'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="5" y="4" width="14" height="17" rx="3" />
      <path d="M9 4V3a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1" />
      <path d="m8.4 13.1 2.4 2.4 4.8-5" />
    </svg>
  )
}

export default function Boton({ variante = 'primario', bloque, tamano, cargando, textoCargando, className = '', children, ...props }) {
  const clases = [
    'btn',
    `btn--${variante}`,
    bloque && 'btn--bloque',
    tamano === 'sm' && 'btn--sm',
    cargando && 'btn--cargando',
    className,
  ].filter(Boolean).join(' ')
  return (
    <button type="button" className={clases} disabled={cargando || props.disabled} aria-busy={cargando || undefined} {...props}>
      {cargando ? <><span className="spinner" aria-hidden="true" />{textoCargando ?? children}</> : children}
    </button>
  )
}

import { useId } from 'react'

// Lista desplegable nativa con el estilo del sistema base.
export default function Selector({ etiqueta, opciones, error, ayuda, placeholder, ocultarEtiqueta, className = '', ...props }) {
  const id = useId()
  const idMensaje = error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined
  return (
    <div className={`campo ${error ? 'campo--error' : ''} ${className}`}>
      <label className={ocultarEtiqueta ? 'sr-only' : 'campo__etiqueta'} htmlFor={id}>{etiqueta}</label>
      <select id={id} className="campo__input campo__select" aria-invalid={error ? true : undefined} aria-describedby={idMensaje} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>{o.texto}</option>
        ))}
      </select>
      {error && <p id={idMensaje} className="campo__mensaje" role="alert">{error}</p>}
      {!error && ayuda && <p id={idMensaje} className="campo__ayuda">{ayuda}</p>}
    </div>
  )
}

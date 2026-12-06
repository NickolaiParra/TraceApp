import { useId, useState } from 'react'
import Icono from './Icono'

export default function CampoTexto({ etiqueta, error, ayuda, tipo = 'text', multilinea, className = '', ...props }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const esClave = tipo === 'password'
  const idMensaje = error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined
  return (
    <div className={`campo ${error ? 'campo--error' : ''} ${className}`}>
      <label className="campo__etiqueta" htmlFor={id}>{etiqueta}</label>
      <div className="campo__control">
        {multilinea ? (
          <textarea
            id={id}
            className="campo__input campo__input--area"
            rows={3}
            aria-invalid={error ? true : undefined}
            aria-describedby={idMensaje}
            {...props}
          />
        ) : (
          <input
            id={id}
            className={`campo__input ${esClave ? 'campo__input--icono' : ''}`}
            type={esClave && visible ? 'text' : tipo}
            aria-invalid={error ? true : undefined}
            aria-describedby={idMensaje}
            {...props}
          />
        )}
        {esClave && (
          <button
            type="button"
            className="campo__icono"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            <Icono nombre={visible ? 'ojoTachado' : 'ojo'} />
          </button>
        )}
      </div>
      {error && <p id={idMensaje} className="campo__mensaje" role="alert">{error}</p>}
      {!error && ayuda && <p id={idMensaje} className="campo__ayuda">{ayuda}</p>}
    </div>
  )
}

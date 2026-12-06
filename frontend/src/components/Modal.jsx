import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import Icono from './Icono'

const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Ventana emergente accesible: atrapa el foco, se cierra con Escape y devuelve el foco al cerrar.
export default function Modal({ titulo, subtitulo, alCerrar, pie, ancho = 'md', sinCerrar = false, children }) {
  const ref = useRef(null)
  const idTitulo = useId()

  useEffect(() => {
    const anterior = document.activeElement
    const nodo = ref.current
    const primero = nodo.querySelector('[data-autofocus]') || nodo.querySelector(ENFOCABLES)
    primero?.focus()
    const teclado = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); alCerrar() }
      if (e.key !== 'Tab') return
      const lista = [...nodo.querySelectorAll(ENFOCABLES)]
      if (!lista.length) return
      const [a, z] = [lista[0], lista[lista.length - 1]]
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
    }
    nodo.addEventListener('keydown', teclado)
    document.body.style.overflow = 'hidden'
    return () => {
      nodo.removeEventListener('keydown', teclado)
      document.body.style.overflow = ''
      anterior?.focus?.()
    }
  }, [alCerrar])

  return createPortal(
    <div className="modal__fondo" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <div ref={ref} className={`modal modal--${ancho}`} role="dialog" aria-modal="true" aria-labelledby={idTitulo}>
        <div className="modal__cabecera">
          <div>
            <h2 id={idTitulo} className="modal__titulo">{titulo}</h2>
            {subtitulo && <p className="modal__subtitulo">{subtitulo}</p>}
          </div>
          {!sinCerrar && (
            <button type="button" className="modal__cerrar" onClick={alCerrar} aria-label="Cerrar">
              <Icono nombre="cerrar" />
            </button>
          )}
        </div>
        <div className="modal__cuerpo">{children}</div>
        {pie && <div className="modal__pie">{pie}</div>}
      </div>
    </div>,
    document.body,
  )
}

// Confirmación breve (por ejemplo «Tarea creada»).
export function ModalExito({ titulo, children, textoBoton = 'Entendido', alCerrar, accionSecundaria }) {
  return (
    <Modal titulo={titulo} alCerrar={alCerrar} ancho="sm" pie={<>{accionSecundaria}<button type="button" className="btn btn--primario" data-autofocus onClick={alCerrar}>{textoBoton}</button></>}>
      <div className="modal__exito">
        <span className="modal__exito-icono"><Icono nombre="check" tamano={28} /></span>
        <div>{children}</div>
      </div>
    </Modal>
  )
}

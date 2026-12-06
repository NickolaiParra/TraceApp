import { useEffect, useId, useRef, useState } from 'react'

// M-03 · Menú de tarjeta
export default function MenuTarjeta({ tarea, opciones, etiqueta }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)
  const id = useId()

  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => !ref.current?.contains(e.target) && setAbierto(false)
    const tecla = (e) => {
      if (e.key === 'Escape') { setAbierto(false); ref.current?.querySelector('button')?.focus() }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const items = [...ref.current.querySelectorAll('[role="menuitem"]')]
        const i = items.indexOf(document.activeElement)
        const sig = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
        items[sig]?.focus()
      }
    }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    ref.current.querySelector('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])

  return (
    <div className="menu-tarjeta" ref={ref}>
      <button
        type="button"
        className={etiqueta ? 'btn btn--secundario btn--sm' : 'menu-tarjeta__boton'}
        aria-label={etiqueta ? undefined : `Opciones de ${tarea.id}`}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => setAbierto((v) => !v)}
      >
        {etiqueta}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
      </button>
      {abierto && (
        <ul id={id} role="menu" className="menu-tarjeta__lista">
          {opciones.map((o) => (
            <li key={o.texto} role="none">
              <button type="button" role="menuitem" className={o.peligro ? 'menu-tarjeta__peligro' : undefined} onClick={() => { setAbierto(false); o.accion() }}>{o.texto}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

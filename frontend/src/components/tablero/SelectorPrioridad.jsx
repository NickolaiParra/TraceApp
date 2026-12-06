import { PRIORIDADES } from '../../data/catalogos'

const SIMBOLO = { alta: '⌃', media: '=', baja: '⌄' }

// Alta / Media / Baja como botones de opción.
export default function SelectorPrioridad({ leyenda, nombre, valor, onChange }) {
  return (
    <fieldset className="opciones">
      <legend>{leyenda}</legend>
      {Object.entries(PRIORIDADES).map(([clave, texto]) => (
        <label key={clave} className={`opcion opcion--${clave}`}>
          <input type="radio" name={nombre} value={clave} checked={valor === clave} onChange={() => onChange(clave)} />
          <span><span aria-hidden="true">{SIMBOLO[clave]}</span>{texto}</span>
        </label>
      ))}
    </fieldset>
  )
}

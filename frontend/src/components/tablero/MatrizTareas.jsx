import { Avatar, EtiquetaSla } from '../Etiquetas'
import { PRIORIDADES } from '../../data/catalogos'

export const ORDEN = ['alta', 'media', 'baja']

// Tareas por responsable de agencia × prioridad (escritorio) o lista por prioridad (móvil).
// Compartida por los tableros de Allianz y de la agencia.
export default function MatrizTareas({ visibles, responsables, tarjeta, esMovil }) {
  if (esMovil) {
    return (
      <div className="lista-prioridad">
        {ORDEN.map((p) => {
          const grupo = visibles.filter((t) => t.prioridad === p)
          return (
            <section key={p} className={`lista-prioridad__grupo lista-prioridad__grupo--${p}`} aria-labelledby={`grupo-${p}`}>
              <h2 id={`grupo-${p}`} className="lista-prioridad__titulo">Prioridad {PRIORIDADES[p].toLowerCase()} <span>({grupo.length})</span></h2>
              {grupo.length ? <ul className="lista-tarjetas">{grupo.map((t) => tarjeta(t, true))}</ul>
                : <div className="vacio vacio--compacto">Sin tareas</div>}
            </section>
          )
        })}
      </div>
    )
  }
  return (
    <div className="matriz" role="table" aria-label="Tareas por responsable y prioridad">
      <div className="matriz__fila matriz__cabecera" role="row">
        <div role="columnheader">Responsable</div>
        {ORDEN.map((p) => (
          <div key={p} role="columnheader" className={`matriz__col--${p}`}>
            Prioridad {PRIORIDADES[p].toLowerCase()} <span>({visibles.filter((t) => t.prioridad === p).length})</span>
          </div>
        ))}
      </div>
      {responsables.map((r) => {
        const suyas = visibles.filter((t) => t.responsable === r.id)
        return (
          <div key={r.id} className="matriz__fila" role="row">
            <div role="rowheader" className="matriz__persona">
              <Avatar nombre={r.nombre} />
              <div>
                <p className="matriz__nombre">{r.nombre}</p>
                <p className="matriz__cargo">{r.cargo}</p>
                <p className="matriz__cuenta">{suyas.length} {suyas.length === 1 ? 'tarea' : 'tareas'}</p>
              </div>
            </div>
            {ORDEN.map((p) => {
              const celda = suyas.filter((t) => t.prioridad === p)
              return (
                <div key={p} role="cell" className={`matriz__celda matriz__col--${p}`}>
                  {celda.length ? <ul className="lista-tarjetas">{celda.map((t) => tarjeta(t))}</ul>
                    : <div className="vacio vacio--compacto"><strong>Sin tareas</strong>No hay tareas asignadas</div>}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

// Leyenda de prefijos, SLA y prioridad bajo el tablero.
export function LeyendaTablero({ areas }) {
  return (
    <div className="leyenda">
      {areas.length > 0 && <p><strong>Prefijos:</strong> {areas.map((a) => `${a.prefijo} ${a.nombre}`).join(' · ')}</p>}
      <p className="leyenda__fila"><strong>SLA:</strong> <EtiquetaSla sla="en_tiempo" /> <EtiquetaSla sla="por_vencer" /> <EtiquetaSla sla="vencida" /></p>
      <p className="leyenda__fila">
        <strong>Prioridad:</strong>
        {ORDEN.map((p) => <span key={p} className={`leyenda__barra leyenda__barra--${p}`}>{PRIORIDADES[p]}</span>)}
        <span>La barra lateral de cada tarjeta indica su prioridad.</span>
      </p>
    </div>
  )
}

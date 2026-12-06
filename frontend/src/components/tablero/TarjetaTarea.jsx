import { Link } from 'react-router-dom'
import Icono from '../Icono'
import { EtiquetaEstado, EtiquetaSla } from '../Etiquetas'
import MenuTarjeta from './MenuTarjeta'
import { fecha } from '../../utils'

export default function TarjetaTarea({ tarea, enlace, opciones, responsable, resaltada }) {
  return (
    <article className={`tarjeta-tarea tarjeta-tarea--${tarea.prioridad} ${resaltada ? 'tarjeta-tarea--nueva' : ''}`}>
      <div className="tarjeta-tarea__fila">
        <span className="tarjeta-tarea__id">{tarea.id}</span>
        {opciones && <MenuTarjeta tarea={tarea} opciones={opciones} />}
      </div>
      <h3 className="tarjeta-tarea__nombre">
        <Link to={enlace} className="tarjeta-tarea__enlace">{tarea.nombre}</Link>
      </h3>
      <p className="tarjeta-tarea__tipo">{tarea.tipo}{responsable && ` · ${responsable}`}</p>
      <div><EtiquetaEstado estado={tarea.estado} /></div>
      <p className="tarjeta-tarea__fecha">
        <Icono nombre="calendario" tamano={14} />
        <span className="sr-only">Fecha límite:</span> {fecha(tarea.fechaLimite)}
      </p>
      <div className="tarjeta-tarea__fila">
        <EtiquetaSla sla={tarea.sla} />
        {tarea.ronda > 0 && <span className="tarjeta-tarea__ronda">Ronda de ajuste {tarea.ronda}</span>}
      </div>
    </article>
  )
}

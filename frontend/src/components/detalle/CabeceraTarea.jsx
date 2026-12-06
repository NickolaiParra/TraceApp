import { Link, NavLink } from 'react-router-dom'
import { EtiquetaEstado, EtiquetaPrioridad } from '../Etiquetas'
import MenuTarjeta from '../tablero/MenuTarjeta'
import Icono from '../Icono'

export const PESTANAS = [
  ['', 'Resumen'],
  ['brief', 'Brief y archivos'],
  ['seguimiento', 'Seguimiento'],
  ['comunicacion', 'Comunicación'],
]

// Cabecera común del detalle de tarea: migas, volver, etiquetas, título, opciones y pestañas.
export default function CabeceraTarea({ tarea, areaNombre, base, volverA, textoVolver = 'Volver al tablero', sinLeer = 0, opciones, accion, seccion, inicio = '/allianz/tablero', textoBrief, textoInicio = 'Tablero', sinPestanas = false }) {
  return (
    <div className="cabecera-tarea">
      <div className="cabecera-tarea__barra">
        <nav aria-label="Migas de pan" className="encabezado__migas">
          <Link to={inicio}>{textoInicio}</Link> / {seccion
            ? <><Link to={base}>Detalle de tarea</Link> / <span aria-current="page">{seccion}</span></>
            : <span aria-current="page">Detalle de tarea</span>}
        </nav>
        <div className="encabezado__acciones">
          <button type="button" className="campana" aria-label={`Notificaciones, ${sinLeer} sin leer`}>
            <Icono nombre="campana" />
            {sinLeer > 0 && <span className="campana__contador" aria-hidden="true">{sinLeer}</span>}
          </button>
          <Link to={volverA} className="btn btn--secundario btn--sm"><span aria-hidden="true">←</span> {textoVolver}</Link>
        </div>
      </div>
      <div className="cabecera-tarea__titulo">
        <div>
          <p className="cabecera-tarea__etiquetas">
            <strong>{tarea.id}</strong>
            <EtiquetaPrioridad prioridad={tarea.prioridad} />
            <EtiquetaEstado estado={tarea.estado} />
          </p>
          <h1 className="encabezado__titulo">{tarea.nombre}</h1>
          <p className="encabezado__subtitulo">
            {areaNombre} · {tarea.tipo}{tarea.ronda > 0 ? ` · Ronda de ajuste ${tarea.ronda}` : tarea.estado === 'por_aceptar' ? ' · Pendiente de aceptación' : ''}
          </p>
        </div>
        {(opciones?.length > 0 || accion) && (
          <div className="cabecera-tarea__opciones">
            {accion}
            {opciones?.length > 0 && <MenuTarjeta tarea={tarea} opciones={opciones} etiqueta="Opciones" />}
          </div>
        )}
      </div>
      {!sinPestanas && <nav className="pestanas" aria-label="Secciones de la tarea">
        {PESTANAS.map(([ruta, texto]) => (
          <NavLink key={ruta} end to={ruta ? `${base}/${ruta}` : base} className="pestanas__enlace">{ruta === 'brief' && textoBrief ? textoBrief : texto}</NavLink>
        ))}
      </nav>}
    </div>
  )
}

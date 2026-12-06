import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Encabezado, { Pie } from '../../layout/Encabezado'
import { EtiquetaEstado } from '../../components/Etiquetas'
import { useSesion } from '../../auth/SesionContext'
import useEsMovil from '../../hooks/useEsMovil'
import { RESULTADOS_REVISION, contarNoLeidas, listarAreas, listarRevisiones } from '../../services/api'
import { ahora, fecha, fechaCorta, fechaHora } from '../../utils'
import '../allianz/tablero.css'
import '../allianz/detalle.css'
import './jefe.css'

const PESTANAS = [['todas', 'Todas'], ['pendientes', 'Pendientes'], ['respondidas', 'Respondidas']]

// Texto de la columna «Tu revisión».
export function textoRevision(r) {
  if (r.estado === 'pendiente') return RESULTADOS_REVISION.pendiente
  if (r.estado === 'visto_bueno') return `Visto bueno${r.version === 1 ? ' · 1.ª entrega' : ''}`
  return `Ajustes sugeridos · ${fechaCorta(r.respondidaEn).split(' · ')[0]}`
}

// V-17 · Bandeja de revisión (Jefe de área): solo las tareas que Allianz le envía.
export default function BandejaJefe() {
  const { usuario } = useSesion()
  const esMovil = useEsMovil()
  const [filas, setFilas] = useState(null)
  const [areas, setAreas] = useState([])
  const [sinLeer, setSinLeer] = useState(0)
  const [pestana, setPestana] = useState('todas')

  useEffect(() => {
    listarRevisiones(usuario.id).then(setFilas)
    listarAreas().then(setAreas)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [usuario.id, usuario.rol])

  const area = areas.find((a) => a.prefijo === usuario.area)?.nombre
  const pendientes = filas?.filter((f) => f.revision.estado === 'pendiente') ?? []
  const respondidas = filas?.filter((f) => f.revision.estado !== 'pendiente') ?? []
  const visibles = { todas: filas ?? [], pendientes, respondidas }[pestana]
  const indicadores = [
    ['Pendientes de tu revisión', pendientes.length, 'advertencia'],
    ['Aprobadas en primera entrega', respondidas.filter((f) => f.revision.estado === 'visto_bueno' && f.revision.version === 1).length, 'exito'],
    ['Con ajustes sugeridos', respondidas.filter((f) => f.revision.estado === 'ajustes').length, 'azul'],
  ]
  const accion = ({ tarea, revision }) => {
    if (revision.estado === 'pendiente') return <Link className="btn btn--primario btn--sm" to={`/jefe/tareas/${tarea.id}`}>Revisar</Link>
    if (['finalizado', 'cancelada'].includes(tarea.estado)) return <span className="texto-sec">Sin acción</span>
    return <Link to={`/jefe/tareas/${tarea.id}`}>Ver revisión</Link>
  }
  const claseRevision = (r) => `bandeja__revision bandeja__revision--${r.estado}`

  return (
    <>
      <Encabezado titulo="Bandeja de revisión"
        subtitulo={`${area ? `${area} · ` : ''}Aquí solo aparecen las tareas que Allianz te envía para revisión`} sinLeer={sinLeer} />

      <div className="indicadores">
        {indicadores.map(([texto, valor, tono]) => (
          <div key={texto} className="indicador">
            <p className="indicador__texto">{texto}</p>
            <p className={`indicador__valor indicador__valor--${tono}`}>{filas ? valor : '–'}</p>
          </div>
        ))}
      </div>

      <div className="pestanas" role="tablist" aria-label="Filtrar revisiones">
        {PESTANAS.map(([clave, texto]) => (
          <button key={clave} type="button" role="tab" aria-selected={pestana === clave}
            className={`pestanas__enlace ${pestana === clave ? 'active' : ''}`} onClick={() => setPestana(clave)}>
            {texto} · {{ todas: filas?.length ?? 0, pendientes: pendientes.length, respondidas: respondidas.length }[clave]}
          </button>
        ))}
      </div>

      {!filas ? (
        <p className="cargando" role="status">Cargando revisiones…</p>
      ) : visibles.length === 0 ? (
        <div className="vacio vacio--tablero">
          <strong>{filas.length ? 'No hay tareas en esta pestaña' : 'Aún no tienes tareas para revisar'}</strong>
          <p>Cuando el Administrador de Allianz te envíe una entrega para revisión, aparecerá aquí.</p>
        </div>
      ) : esMovil ? (
        <ul className="bandeja-tarjetas">
          {visibles.map((f) => (
            <li key={f.tarea.id} className="tarjeta bandeja-tarjeta">
              <p className="bandeja-tarjeta__fila"><strong>{f.tarea.id}</strong><EtiquetaEstado estado={f.tarea.estado} /></p>
              <p className="bandeja-tarjeta__nombre">{f.tarea.nombre}</p>
              <p className="texto-pequeno">{f.tarea.tipo} · Ronda de ajuste {f.revision.ronda} · Enviada {fecha(f.revision.enviadaEn)}</p>
              <p className={claseRevision(f.revision)}>{textoRevision(f.revision)}</p>
              <div>{accion(f)}</div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr><th>ID</th><th>Tarea</th><th>Estado</th><th>Ronda de ajuste</th><th>Enviada</th><th>Tu revisión</th><th><span className="sr-only">Acción</span></th></tr>
            </thead>
            <tbody>
              {visibles.map((f) => (
                <tr key={f.tarea.id}>
                  <td><strong>{f.tarea.id}</strong></td>
                  <td><strong>{f.tarea.nombre}</strong><span className="tabla__sub">{f.tarea.tipo}</span></td>
                  <td><EtiquetaEstado estado={f.tarea.estado} /></td>
                  <td>Ronda de ajuste {f.revision.ronda}</td>
                  <td>{fecha(f.revision.enviadaEn)}</td>
                  <td className={claseRevision(f.revision)}>{textoRevision(f.revision)}</td>
                  <td>{accion(f)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pie izquierda="Allianz · Jefe de área · Seguimiento de producción audiovisual" derecha={`Actualizado: ${fechaHora(ahora())}`} />
    </>
  )
}

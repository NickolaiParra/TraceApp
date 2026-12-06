import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Pie } from '../../layout/Encabezado'
import CabeceraTarea from '../../components/detalle/CabeceraTarea'
import { BotonDescarga } from '../../components/detalle/BriefArchivos'
import { LineaTiempo } from '../../components/detalle/Seguimiento'
import { useSesion } from '../../auth/SesionContext'
import { contarNoLeidas, listarAreas, obtenerSolicitud } from '../../services/api'
import { ESTADOS } from '../../data/catalogos'
import { ahora, fechaCorta, fechaHora } from '../../utils'
import { descargaDisponible } from './MisSolicitudes'
import '../allianz/tablero.css'
import '../allianz/detalle.css'
import './solicitante.css'

// V-21 · Detalle de tarea (Solicitante): solo lectura; la descarga se habilita tras la aprobación de Allianz.
export default function DetalleSolicitud() {
  const { id } = useParams()
  const { usuario } = useSesion()
  const [tarea, setTarea] = useState(null)
  const [error, setError] = useState('')
  const [areas, setAreas] = useState([])
  const [sinLeer, setSinLeer] = useState(0)

  useEffect(() => {
    obtenerSolicitud(id, usuario.area).then(setTarea).catch((e) => setError(e.message))
    listarAreas().then(setAreas)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [id, usuario.area, usuario.rol])

  if (error) {
    return (
      <div className="vacio vacio--tablero">
        <strong>No encontramos la solicitud {id}</strong>
        <p>{error}</p>
        <Link className="btn btn--primario" to="/solicitante/solicitudes">Volver a mis solicitudes</Link>
      </div>
    )
  }
  if (!tarea) return <p className="cargando" role="status">Cargando solicitud…</p>

  const areaNombre = areas.find((a) => a.prefijo === tarea.area)?.nombre ?? tarea.area
  const ultima = tarea.entregas.at(-1)
  const disponible = descargaDisponible(tarea)
  const info = [
    ['Área', `${areaNombre} (${tarea.area})`],
    ['Tipo de entregable', tarea.tipo],
    ['Fecha de creación', fechaHora(tarea.fechaCreacion)],
    ['Fecha límite', fechaHora(tarea.fechaLimite)],
    ['Ronda de ajuste actual', tarea.ronda > 0 ? `Ronda de ajuste ${tarea.ronda}${ultima ? ` · Entrega v${ultima.version}` : ''}` : 'Sin rondas de ajuste'],
    ['Estado actual', ESTADOS[tarea.estado]],
  ]

  return (
    <>
      <CabeceraTarea tarea={tarea} areaNombre={areaNombre} base={`/solicitante/tareas/${tarea.id}`} volverA="/solicitante/solicitudes"
        textoVolver="Volver a mis solicitudes" inicio="/solicitante/solicitudes" textoInicio="Mis solicitudes" sinLeer={sinLeer} sinPestanas />
      <div className="detalle-panel detalle-columnas">
        <div className="detalle-columnas__principal">
          <section className="tarjeta" aria-labelledby="info-general">
            <h2 id="info-general" className="tarjeta__titulo">Información general</h2>
            <dl className="datos">
              {info.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </section>
          <LineaTiempo eventos={tarea.eventos} titulo="Línea de tiempo de estados" subtitulo="Cada cambio de estado de la tarea queda registrado aquí." />
        </div>
        <aside className="detalle-columnas__lateral">
          <section className="tarjeta" aria-labelledby="archivos">
            <h2 id="archivos" className="tarjeta__titulo">Archivos y versiones</h2>
            {tarea.entregas.length ? (
              <ul className="archivos-solicitud">
                {[...tarea.entregas].reverse().map((e, i) => (
                  <li key={e.version} className={`archivo ${disponible && i === 0 ? 'archivo--aprobado' : ''}`}>
                    <span className="archivo__icono" aria-hidden="true">▤</span>
                    <div className="archivo__datos">
                      <strong>v{e.version} · Ronda de ajuste {e.ronda} · {e.archivo}</strong>
                      <span>{e.tipo} · {e.tamano} · {fechaHora(e.fecha)}{disponible && i === 0 ? ' · Versión aprobada' : ''}</span>
                    </div>
                    {disponible ? <BotonDescarga nombre={e.archivo} /> : <span className="etiqueta etiqueta--bloqueado">Bloqueado</span>}
                  </li>
                ))}
              </ul>
            ) : <p className="texto-sec">La agencia aún no ha cargado versiones.</p>}
            <p className={`alerta ${disponible ? 'alerta--exito' : 'alerta--info'}`}>
              <span>{disponible
                ? `Allianz aprobó la entrega v${ultima?.version}${tarea.cierre ? ` el ${fechaHora(tarea.cierre.fecha)}` : ''}. Ya puedes descargar el material.`
                : 'La descarga se habilita solo después de que Allianz apruebe la tarea.'}</span>
            </p>
          </section>
          <section className="tarjeta" aria-labelledby="comentarios">
            <h2 id="comentarios" className="tarjeta__titulo">Comentarios por ronda de ajuste</h2>
            {tarea.rondas.length || tarea.cierre?.comentario ? (
              <ul className="comentarios-ronda">
                {tarea.rondas.map((r) => (
                  <li key={r.numero}>
                    <p className="comentarios-ronda__titulo">Ronda de ajuste {r.numero} · v{r.version} · {fechaCorta(r.fecha).split(' · ')[0]}</p>
                    <p>{r.descripcion}</p>
                  </li>
                ))}
                {tarea.cierre?.comentario && (
                  <li>
                    <p className="comentarios-ronda__titulo comentarios-ronda__titulo--cierre">Comentario de cierre · {fechaCorta(tarea.cierre.fecha).split(' · ')[0]}</p>
                    <p>{tarea.cierre.comentario}</p>
                  </li>
                )}
              </ul>
            ) : <p className="texto-sec">Sin rondas de ajuste hasta ahora.</p>}
          </section>
        </aside>
      </div>
      <Pie izquierda={`Allianz · Solicitante · ${areaNombre} (${tarea.area}) · Seguimiento de producción audiovisual`} derecha={`Actualizado: ${fechaHora(ahora())}`} />
    </>
  )
}

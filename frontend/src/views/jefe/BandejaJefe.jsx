import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Encabezado, { Pie } from '../../layout/Encabezado'
import { EtiquetaEstado } from '../../components/Etiquetas'
import { useSesion } from '../../auth/SesionContext'
import useEsMovil from '../../hooks/useEsMovil'
import { ESTADOS } from '../../data/catalogos'
import { RESULTADOS_REVISION, contarNoLeidas, listarAreas, listarRevisiones } from '../../services/api'
import { ahora, fecha, fechaCorta, fechaHora } from '../../utils'
import '../allianz/tablero.css'
import '../allianz/detalle.css'
import './jefe.css'

const PESTANAS = [['todas', 'Todas'], ['pendientes', 'Pendientes'], ['respondidas', 'Respondidas']]
const FILTROS = { texto: '', estado: '', ronda: '', enviada: '', revision: '' }
const PERIODOS = { '7': 'Últimos 7 días', '30': 'Últimos 30 días' }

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
  const [filtros, setFiltros] = useState(FILTROS)
  const [verFiltros, setVerFiltros] = useState(false)

  useEffect(() => {
    listarRevisiones(usuario.id).then(setFilas)
    listarAreas().then(setAreas)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [usuario.id, usuario.rol])

  const area = areas.find((a) => a.prefijo === usuario.area)?.nombre
  const pendientes = filas?.filter((f) => f.revision.estado === 'pendiente') ?? []
  const respondidas = filas?.filter((f) => f.revision.estado !== 'pendiente') ?? []
  const porPestana = { todas: filas ?? [], pendientes, respondidas }[pestana]
  const visibles = useMemo(() => {
    const texto = filtros.texto.trim().toLowerCase()
    const hoy = ahora()
    return porPestana.filter(({ tarea, revision }) => {
      if (texto && !`${tarea.id} ${tarea.nombre} ${tarea.tipo}`.toLowerCase().includes(texto)) return false
      if (filtros.estado && tarea.estado !== filtros.estado) return false
      if (filtros.ronda && String(revision.ronda) !== filtros.ronda) return false
      if (filtros.revision && revision.estado !== filtros.revision) return false
      if (filtros.enviada && (new Date(hoy) - new Date(revision.enviadaEn)) / 86400000 > Number(filtros.enviada)) return false
      return true
    })
  }, [porPestana, filtros])
  const cambiar = (clave) => (e) => setFiltros((f) => ({ ...f, [clave]: e.target.value }))
  const hayFiltros = Object.values(filtros).some(Boolean)
  const opcionesEstado = [...new Set((filas ?? []).map((f) => f.tarea.estado))]
  const opcionesRonda = [...new Set((filas ?? []).map((f) => f.revision.ronda))].sort((a, b) => a - b)
  const control = {
    texto: <input className="campo__input filtro-col" type="search" placeholder="ID o nombre" aria-label="Filtrar por ID o nombre de tarea" value={filtros.texto} onChange={cambiar('texto')} />,
    estado: (
      <select className="campo__input filtro-col" aria-label="Filtrar por estado" value={filtros.estado} onChange={cambiar('estado')}>
        <option value="">Todos</option>
        {opcionesEstado.map((e) => <option key={e} value={e}>{ESTADOS[e]}</option>)}
      </select>
    ),
    ronda: (
      <select className="campo__input filtro-col" aria-label="Filtrar por ronda de ajuste" value={filtros.ronda} onChange={cambiar('ronda')}>
        <option value="">Todas</option>
        {opcionesRonda.map((r) => <option key={r} value={r}>Ronda {r}</option>)}
      </select>
    ),
    enviada: (
      <select className="campo__input filtro-col" aria-label="Filtrar por fecha de envío" value={filtros.enviada} onChange={cambiar('enviada')}>
        <option value="">Cualquier fecha</option>
        {Object.entries(PERIODOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    ),
    revision: (
      <select className="campo__input filtro-col" aria-label="Filtrar por tu revisión" value={filtros.revision} onChange={cambiar('revision')}>
        <option value="">Todas</option>
        {Object.entries(RESULTADOS_REVISION).map(([v, t]) => <option key={v} value={v}>{v === 'pendiente' ? 'Pendiente' : t}</option>)}
      </select>
    ),
  }
  const limpiar = hayFiltros && <button type="button" className="btn btn--enlace" onClick={() => setFiltros(FILTROS)}>Limpiar filtros</button>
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
      ) : filas.length === 0 ? (
        <div className="vacio vacio--tablero">
          <strong>Aún no tienes tareas para revisar</strong>
          <p>Cuando el Administrador de Allianz te envíe una entrega para revisión, aparecerá aquí.</p>
        </div>
      ) : esMovil ? (
        <>
        <button type="button" className="btn btn--secundario btn--bloque" aria-expanded={verFiltros} onClick={() => setVerFiltros((v) => !v)}>
          Filtros{hayFiltros ? ' (activos)' : ''} {verFiltros ? '−' : '+'}
        </button>
        {verFiltros && (
          <div className="filtros-bandeja">
            {[['texto', 'Tarea'], ['estado', 'Estado'], ['ronda', 'Ronda de ajuste'], ['enviada', 'Enviada'], ['revision', 'Tu revisión']].map(([k, t]) => (
              <label key={k} className="campo"><span className="campo__etiqueta">{t}</span>{control[k]}</label>
            ))}
            {limpiar}
          </div>
        )}
        {visibles.length === 0 && <div className="vacio vacio--compacto">Ninguna tarea coincide con los filtros.</div>}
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
        </>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr><th>ID</th><th>Tarea</th><th>Estado</th><th>Ronda de ajuste</th><th>Enviada</th><th>Tu revisión</th><th><span className="sr-only">Acción</span></th></tr>
              <tr className="tabla__filtros">
                <th colSpan={2}>{control.texto}</th>
                <th>{control.estado}</th>
                <th>{control.ronda}</th>
                <th>{control.enviada}</th>
                <th>{control.revision}</th>
                <th>{limpiar}</th>
              </tr>
            </thead>
            <tbody>
              {visibles.length === 0 && <tr><td colSpan={7} className="texto-sec tabla__vacia">Ninguna tarea coincide con los filtros.</td></tr>}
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

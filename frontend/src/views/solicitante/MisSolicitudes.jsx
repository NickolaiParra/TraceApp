import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Encabezado, { Pie } from '../../layout/Encabezado'
import { EtiquetaEstado } from '../../components/Etiquetas'
import { useSesion } from '../../auth/SesionContext'
import useEsMovil from '../../hooks/useEsMovil'
import { contarNoLeidas, listarAreas, listarSolicitudes } from '../../services/api'
import { ESTADOS } from '../../data/catalogos'
import { ahora, fecha, fechaHora } from '../../utils'
import '../allianz/tablero.css'
import '../allianz/detalle.css'
import '../jefe/jefe.css'

const CERRADAS = ['finalizado', 'cancelada', 'rechazada']
const PESTANAS = [['todas', 'Todas'], ['en_curso', 'En curso'], ['finalizadas', 'Finalizadas']]
const FILTROS = { texto: '', estado: '', ronda: '', limite: '', descarga: '' }
const LIMITES = { vencidas: 'Fecha vencida', '7': 'Próximos 7 días' }
export const descargaDisponible = (t) => t.estado === 'finalizado'

// V-20 · Mis solicitudes (Solicitante): solo las tareas de su área, en solo lectura.
export default function MisSolicitudes() {
  const { usuario } = useSesion()
  const esMovil = useEsMovil()
  const [tareas, setTareas] = useState(null)
  const [areas, setAreas] = useState([])
  const [sinLeer, setSinLeer] = useState(0)
  const [pestana, setPestana] = useState('todas')
  const [filtros, setFiltros] = useState(FILTROS)
  const [verFiltros, setVerFiltros] = useState(false)

  useEffect(() => {
    listarSolicitudes(usuario.area).then(setTareas)
    listarAreas().then(setAreas)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [usuario.area, usuario.rol])

  const area = areas.find((a) => a.prefijo === usuario.area)?.nombre ?? usuario.area
  const enCurso = tareas?.filter((t) => !CERRADAS.includes(t.estado)) ?? []
  const finalizadas = tareas?.filter((t) => t.estado === 'finalizado') ?? []
  const porPestana = { todas: tareas ?? [], en_curso: enCurso, finalizadas }[pestana]
  const visibles = useMemo(() => {
    const texto = filtros.texto.trim().toLowerCase()
    const hoy = ahora().slice(0, 10)
    return porPestana.filter((t) => {
      if (texto && !`${t.id} ${t.nombre} ${t.tipo}`.toLowerCase().includes(texto)) return false
      if (filtros.estado && t.estado !== filtros.estado) return false
      if (filtros.ronda && String(t.ronda) !== filtros.ronda) return false
      if (filtros.descarga && String(descargaDisponible(t)) !== filtros.descarga) return false
      const limite = t.fechaLimite.slice(0, 10)
      if (filtros.limite === 'vencidas' && !(limite < hoy && !CERRADAS.includes(t.estado))) return false
      if (filtros.limite === '7' && !(limite >= hoy && (new Date(limite) - new Date(hoy)) / 86400000 <= 7)) return false
      return true
    })
  }, [porPestana, filtros])
  const cambiar = (clave) => (e) => setFiltros((f) => ({ ...f, [clave]: e.target.value }))
  const hayFiltros = Object.values(filtros).some(Boolean)
  const control = {
    texto: <input className="campo__input filtro-col" type="search" placeholder="ID o nombre" aria-label="Filtrar por ID o nombre de tarea" value={filtros.texto} onChange={cambiar('texto')} />,
    estado: (
      <select className="campo__input filtro-col" aria-label="Filtrar por estado" value={filtros.estado} onChange={cambiar('estado')}>
        <option value="">Todos</option>
        {[...new Set((tareas ?? []).map((t) => t.estado))].map((e) => <option key={e} value={e}>{ESTADOS[e]}</option>)}
      </select>
    ),
    ronda: (
      <select className="campo__input filtro-col" aria-label="Filtrar por ronda de ajuste" value={filtros.ronda} onChange={cambiar('ronda')}>
        <option value="">Todas</option>
        {[...new Set((tareas ?? []).map((t) => t.ronda))].sort((a, b) => a - b).map((r) => <option key={r} value={r}>{r ? `Ronda ${r}` : 'Sin rondas'}</option>)}
      </select>
    ),
    limite: (
      <select className="campo__input filtro-col" aria-label="Filtrar por fecha límite" value={filtros.limite} onChange={cambiar('limite')}>
        <option value="">Cualquier fecha</option>
        {Object.entries(LIMITES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    ),
    descarga: (
      <select className="campo__input filtro-col" aria-label="Filtrar por descarga" value={filtros.descarga} onChange={cambiar('descarga')}>
        <option value="">Todas</option>
        <option value="true">Disponible</option>
        <option value="false">Tras la aprobación</option>
      </select>
    ),
  }
  const limpiar = hayFiltros && <button type="button" className="btn btn--enlace" onClick={() => setFiltros(FILTROS)}>Limpiar filtros</button>
  const descarga = (t) => descargaDisponible(t)
    ? <span className="descarga descarga--disponible">Disponible</span>
    : <span className="descarga">Tras la aprobación</span>
  const enlace = (t) => <Link to={`/solicitante/tareas/${t.id}`}>Ver detalle</Link>
  const indicadores = [
    ['En curso', enCurso.length, 'advertencia'],
    ['Finalizadas', finalizadas.length, 'exito'],
    ['Con descarga disponible', (tareas ?? []).filter(descargaDisponible).length, 'azul'],
  ]

  return (
    <>
      <Encabezado titulo={`Solicitudes de ${area}`} subtitulo={`Solo ves las tareas de tu área (${usuario.area})`} sinLeer={sinLeer} />

      <div className="indicadores">
        {indicadores.map(([texto, valor, tono]) => (
          <div key={texto} className="indicador">
            <p className="indicador__texto">{texto}</p>
            <p className={`indicador__valor indicador__valor--${tono}`}>{tareas ? valor : '–'}</p>
          </div>
        ))}
      </div>

      <div className="pestanas" role="tablist" aria-label="Filtrar solicitudes">
        {PESTANAS.map(([clave, texto]) => (
          <button key={clave} type="button" role="tab" aria-selected={pestana === clave}
            className={`pestanas__enlace ${pestana === clave ? 'active' : ''}`} onClick={() => setPestana(clave)}>
            {texto} · {{ todas: tareas?.length ?? 0, en_curso: enCurso.length, finalizadas: finalizadas.length }[clave]}
          </button>
        ))}
      </div>

      {!tareas ? (
        <p className="cargando" role="status">Cargando solicitudes…</p>
      ) : tareas.length === 0 ? (
        <div className="vacio vacio--tablero">
          <strong>Aún no hay solicitudes de tu área</strong>
          <p>Cuando Allianz registre una tarea para {area}, podrás seguir aquí su avance.</p>
        </div>
      ) : esMovil ? (
        <>
          <button type="button" className="btn btn--secundario btn--bloque" aria-expanded={verFiltros} onClick={() => setVerFiltros((v) => !v)}>
            Filtros{hayFiltros ? ' (activos)' : ''} {verFiltros ? '−' : '+'}
          </button>
          {verFiltros && (
            <div className="filtros-bandeja">
              {[['texto', 'Tarea'], ['estado', 'Estado'], ['ronda', 'Ronda de ajuste'], ['limite', 'Fecha límite'], ['descarga', 'Descarga']].map(([k, t]) => (
                <label key={k} className="campo"><span className="campo__etiqueta">{t}</span>{control[k]}</label>
              ))}
              {limpiar}
            </div>
          )}
          {visibles.length === 0 && <div className="vacio vacio--compacto">Ninguna solicitud coincide con los filtros.</div>}
          <ul className="bandeja-tarjetas">
            {visibles.map((t) => (
              <li key={t.id} className="tarjeta bandeja-tarjeta">
                <p className="bandeja-tarjeta__fila"><strong>{t.id}</strong><EtiquetaEstado estado={t.estado} /></p>
                <p className="bandeja-tarjeta__nombre">{t.nombre}</p>
                <p className="texto-pequeno">{t.tipo} · {t.ronda ? `Ronda de ajuste ${t.ronda}` : 'Sin rondas de ajuste'} · Fecha límite {fecha(t.fechaLimite)}</p>
                <p className="bandeja-tarjeta__fila">{descarga(t)}{enlace(t)}</p>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr><th>ID</th><th>Tarea</th><th>Estado</th><th>Ronda de ajuste</th><th>Fecha límite</th><th>Descarga</th><th><span className="sr-only">Acción</span></th></tr>
              <tr className="tabla__filtros">
                <th colSpan={2}>{control.texto}</th>
                <th>{control.estado}</th>
                <th>{control.ronda}</th>
                <th>{control.limite}</th>
                <th>{control.descarga}</th>
                <th>{limpiar}</th>
              </tr>
            </thead>
            <tbody>
              {visibles.length === 0 && <tr><td colSpan={7} className="texto-sec tabla__vacia">Ninguna solicitud coincide con los filtros.</td></tr>}
              {visibles.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.id}</strong></td>
                  <td><strong>{t.nombre}</strong><span className="tabla__sub">{t.tipo}</span></td>
                  <td><EtiquetaEstado estado={t.estado} /></td>
                  <td>{t.ronda ? `Ronda de ajuste ${t.ronda}` : 'Sin rondas'}</td>
                  <td>{fecha(t.fechaLimite)}</td>
                  <td>{descarga(t)}</td>
                  <td>{enlace(t)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pie izquierda={`Allianz · Solicitante · ${area} (${usuario.area}) · Seguimiento de producción audiovisual`} derecha={`Actualizado: ${fechaHora(ahora())}`} />
    </>
  )
}

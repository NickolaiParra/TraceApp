import { useEffect, useMemo, useState } from 'react'
import Encabezado, { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import MatrizTareas, { LeyendaTablero } from '../../components/tablero/MatrizTareas'
import TarjetaTarea from '../../components/tablero/TarjetaTarea'
import FiltrosTablero, { FILTROS_VACIOS, aplicarFiltros } from '../../components/tablero/FiltrosTablero'
import { useSesion } from '../../auth/SesionContext'
import useEsMovil from '../../hooks/useEsMovil'
import { contarNoLeidas, listarAreas, listarResponsablesAgencia, listarTareas, listarTiposEntregable } from '../../services/api'
import { NOMBRE_AGENCIA } from '../../data/catalogos'
import '../allianz/tablero.css'

// V-11 · Tablero de tareas (Agencia): misma matriz que Allianz, sin crear tareas ni menú de opciones.
export default function TableroAgencia() {
  const { usuario } = useSesion()
  const esMovil = useEsMovil()
  const [tareas, setTareas] = useState(null)
  const [tipos, setTipos] = useState([])
  const [areas, setAreas] = useState([])
  const [responsables, setResponsables] = useState([])
  const [sinLeer, setSinLeer] = useState(0)
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [loMio, setLoMio] = useState(false)
  const [verFiltros, setVerFiltros] = useState(false)

  useEffect(() => {
    listarTareas().then(setTareas)
    listarTiposEntregable().then(setTipos)
    listarAreas().then(setAreas)
    listarResponsablesAgencia().then(setResponsables)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [usuario.rol])

  const visibles = useMemo(
    () => (tareas ? aplicarFiltros(tareas, filtros, { soloDe: loMio ? usuario.id : null }) : []),
    [tareas, filtros, loMio, usuario.id],
  )
  const nombreDe = (id) => responsables.find((r) => r.id === id)?.nombre
  const tarjeta = (t, conResponsable) => (
    <li key={t.id}>
      <TarjetaTarea tarea={t} enlace={`/agencia/tareas/${t.id}`} responsable={conResponsable ? nombreDe(t.responsable) : undefined} />
    </li>
  )
  const activas = tareas?.filter((t) => t.estado !== 'cancelada') ?? []

  return (
    <>
      <Encabezado
        titulo="Tablero de tareas"
        subtitulo="Agencia · Seguimiento de producción audiovisual"
        sinLeer={sinLeer}
        acciones={<Boton variante="secundario" aria-pressed={loMio} className={loMio ? 'btn--activo' : ''} onClick={() => setLoMio((v) => !v)}>Lo mío</Boton>}
      />

      {esMovil && (
        <button type="button" className="btn btn--secundario btn--bloque" aria-expanded={verFiltros} aria-controls="panel-filtros" onClick={() => setVerFiltros((v) => !v)}>
          Filtros {verFiltros ? '−' : '+'}
        </button>
      )}
      {(!esMovil || verFiltros) && (
        <div id="panel-filtros">
          <FiltrosTablero filtros={filtros} setFiltros={setFiltros} tipos={tipos} areas={areas} total={visibles.length} />
        </div>
      )}

      {!tareas ? (
        <p className="cargando" role="status">Cargando tareas…</p>
      ) : activas.length === 0 ? (
        <div className="vacio vacio--tablero">
          <strong>Aún no hay tareas asignadas</strong>
          <p>Cuando Allianz cree una tarea para {NOMBRE_AGENCIA}, aparecerá aquí en estado «Por aceptar».</p>
        </div>
      ) : (
        <MatrizTareas visibles={visibles} responsables={responsables} tarjeta={tarjeta} esMovil={esMovil} />
      )}

      <LeyendaTablero areas={areas} />
      <Pie izquierda={`${NOMBRE_AGENCIA} · Agencia · Seguimiento de producción audiovisual`} derecha={`${activas.length} tareas asignadas`} />
    </>
  )
}

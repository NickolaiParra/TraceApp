import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Encabezado, { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import { ModalExito } from '../../components/Modal'
import MatrizTareas, { LeyendaTablero } from '../../components/tablero/MatrizTareas'
import TarjetaTarea from '../../components/tablero/TarjetaTarea'
import FiltrosTablero, { FILTROS_VACIOS, aplicarFiltros } from '../../components/tablero/FiltrosTablero'
import ModalTarea from '../../components/tablero/ModalTarea'
import ModalCambiarPrioridad from '../../components/tablero/ModalCambiarPrioridad'
import ModalCancelarTarea from '../../components/tablero/ModalCancelarTarea'
import { useSesion } from '../../auth/SesionContext'
import useEsMovil from '../../hooks/useEsMovil'
import { contarNoLeidas, listarAreas, listarResponsablesAgencia, listarTareas, listarTiposEntregable } from '../../services/api'
import './tablero.css'

// V-03 · Tablero de tareas (Allianz)
export default function TableroAllianz() {
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const esMovil = useEsMovil()
  const [tareas, setTareas] = useState(null)
  const [tipos, setTipos] = useState([])
  const [areas, setAreas] = useState([])
  const [responsables, setResponsables] = useState([])
  const [sinLeer, setSinLeer] = useState(0)
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [loMio, setLoMio] = useState(false)
  const [verFiltros, setVerFiltros] = useState(false)
  const [modal, setModal] = useState(null) // { tipo, tarea }
  const [nueva, setNueva] = useState(null)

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
  const cerrar = useCallback(() => setModal(null), [])
  const enlace = (t) => `/allianz/tareas/${t.id}`
  const opciones = (t) => [
    { texto: 'Cambiar prioridad', accion: () => setModal({ tipo: 'prioridad', tarea: t }) },
    { texto: 'Ver detalle', accion: () => navegar(enlace(t)) },
    { texto: 'Duplicar tarea', accion: () => setModal({ tipo: 'duplicar', tarea: t }) },
    ...(['finalizado', 'cancelada'].includes(t.estado) ? [] : [
      { texto: 'Cancelar tarea', peligro: true, accion: () => setModal({ tipo: 'cancelar', tarea: t }) },
    ]),
  ]
  const nombreDe = (id) => responsables.find((r) => r.id === id)?.nombre

  const creada = (tarea, tipo) => {
    setTareas((ts) => [...ts, tarea])
    setNueva(tarea.id)
    setModal({ tipo, tarea })
  }
  const actualizada = (tarea) => {
    setTareas((ts) => ts.map((t) => (t.id === tarea.id ? tarea : t)))
    setModal(null)
  }

  const tarjeta = (t, conResponsable) => (
    <li key={t.id}>
      <TarjetaTarea tarea={t} enlace={enlace(t)} opciones={opciones(t)} resaltada={t.id === nueva}
        responsable={conResponsable ? nombreDe(t.responsable) : undefined} />
    </li>
  )

  return (
    <>
      <Encabezado
        titulo="Tablero de tareas - Allianz"
        subtitulo="Allianz · Seguimiento de producción audiovisual"
        sinLeer={sinLeer}
        acciones={<>
          <Boton variante="secundario" aria-pressed={loMio} className={loMio ? 'btn--activo' : ''} onClick={() => setLoMio((v) => !v)}>Lo mío</Boton>
          <Boton onClick={() => setModal({ tipo: 'nueva' })}><span aria-hidden="true">+</span> Nueva tarea</Boton>
        </>}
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
      ) : tareas.length === 0 ? (
        <div className="vacio vacio--tablero">
          <strong>Aún no hay tareas</strong>
          {areas.length ? (
            <>
              <p>Crea la primera tarea para que la agencia la reciba en su tablero.</p>
              <Boton onClick={() => setModal({ tipo: 'nueva' })}><span aria-hidden="true">+</span> Nueva tarea</Boton>
            </>
          ) : (
            <>
              <p>Antes de crear tareas, registra las áreas solicitantes y su prefijo en Usuarios › Áreas.</p>
              <Link className="btn btn--primario" to="/allianz/usuarios">Ir a Usuarios</Link>
            </>
          )}
        </div>
      ) : (
        <MatrizTareas visibles={visibles} responsables={responsables} tarjeta={tarjeta} esMovil={esMovil} />
      )}

      <LeyendaTablero areas={areas} />
      <Pie izquierda="TraceApp · Seguimiento de producción audiovisual" derecha={`${tareas?.length ?? 0} tareas registradas`} />

      {modal?.tipo === 'nueva' && (
        <ModalTarea tipos={tipos} areas={areas} responsables={responsables} usuarioId={usuario.id} alCerrar={cerrar} alGuardar={(t) => creada(t, 'creada')} />
      )}
      {modal?.tipo === 'duplicar' && (
        <ModalTarea base={modal.tarea} tipos={tipos} areas={areas} responsables={responsables} usuarioId={usuario.id} alCerrar={cerrar} alGuardar={(t) => creada(t, 'duplicada')} />
      )}
      {modal?.tipo === 'prioridad' && (
        <ModalCambiarPrioridad tarea={modal.tarea} alCerrar={cerrar} alGuardar={actualizada} />
      )}
      {modal?.tipo === 'cancelar' && (
        <ModalCancelarTarea tarea={modal.tarea} usuarioId={usuario.id} alCerrar={cerrar} alGuardar={actualizada} />
      )}
      {modal?.tipo === 'creada' && (
        <ModalExito titulo="Tarea creada" alCerrar={cerrar}
          accionSecundaria={<Boton variante="secundario" onClick={() => navegar(enlace(modal.tarea))}>Ver detalle</Boton>}>
          <p><strong>{modal.tarea.id}</strong> · {modal.tarea.nombre}</p>
          <p className="texto-sec">La tarea quedó en estado «Por aceptar» y ya aparece en el tablero de la agencia. El SLA inicia cuando la agencia la acepta.</p>
        </ModalExito>
      )}
      {modal?.tipo === 'duplicada' && (
        <ModalExito titulo="Tarea duplicada" alCerrar={cerrar}
          accionSecundaria={<Boton variante="secundario" onClick={() => navegar(enlace(modal.tarea))}>Ver detalle</Boton>}>
          <p>Se creó <strong>{modal.tarea.id}</strong> · {modal.tarea.nombre} como una tarea nueva.</p>
          <p className="texto-sec">La tarea original no cambió. La copia empieza en «Por aceptar».</p>
        </ModalExito>
      )}
    </>
  )
}

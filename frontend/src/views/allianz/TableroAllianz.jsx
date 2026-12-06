import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Encabezado, { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import { ModalExito } from '../../components/Modal'
import { Avatar, EtiquetaSla } from '../../components/Etiquetas'
import TarjetaTarea from '../../components/tablero/TarjetaTarea'
import FiltrosTablero, { FILTROS_VACIOS, aplicarFiltros } from '../../components/tablero/FiltrosTablero'
import ModalTarea from '../../components/tablero/ModalTarea'
import ModalCambiarPrioridad from '../../components/tablero/ModalCambiarPrioridad'
import ModalCancelarTarea from '../../components/tablero/ModalCancelarTarea'
import { useSesion } from '../../auth/SesionContext'
import useEsMovil from '../../hooks/useEsMovil'
import { contarNoLeidas, listarAreas, listarResponsablesAgencia, listarTareas, listarTiposEntregable } from '../../services/api'
import { PRIORIDADES } from '../../data/catalogos'
import './tablero.css'

const ORDEN = ['alta', 'media', 'baja']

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
      ) : esMovil ? (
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
      ) : (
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
      )}

      <div className="leyenda">
        {areas.length > 0 && <p><strong>Prefijos:</strong> {areas.map((a) => `${a.prefijo} ${a.nombre}`).join(' · ')}</p>}
        <p className="leyenda__fila"><strong>SLA:</strong> <EtiquetaSla sla="en_tiempo" /> <EtiquetaSla sla="por_vencer" /> <EtiquetaSla sla="vencida" /></p>
        <p className="leyenda__fila">
          <strong>Prioridad:</strong>
          {ORDEN.map((p) => <span key={p} className={`leyenda__barra leyenda__barra--${p}`}>{PRIORIDADES[p]}</span>)}
          <span>La barra lateral de cada tarjeta indica su prioridad.</span>
        </p>
      </div>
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

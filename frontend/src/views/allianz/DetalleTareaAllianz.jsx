import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import { ModalExito } from '../../components/Modal'
import CabeceraTarea from '../../components/detalle/CabeceraTarea'
import InfoGeneral from '../../components/detalle/InfoGeneral'
import TiempoSla from '../../components/detalle/TiempoSla'
import BriefArchivos from '../../components/detalle/BriefArchivos'
import Seguimiento from '../../components/detalle/Seguimiento'
import { Chat, DocumentosChat, NotasInternas, NotasJefe } from '../../components/detalle/Comunicacion'
import ModalEnviarJefe from '../../components/detalle/ModalEnviarJefe'
import ModalAprobar from '../../components/detalle/ModalAprobar'
import ModalTarea from '../../components/tablero/ModalTarea'
import ModalCambiarPrioridad from '../../components/tablero/ModalCambiarPrioridad'
import ModalCancelarTarea from '../../components/tablero/ModalCancelarTarea'
import { useSesion } from '../../auth/SesionContext'
import {
  agregarNotaInterna, contarNoLeidas, enviarMensaje, listarAreas, listarJefesArea, listarResponsablesAgencia,
  listarTiposEntregable, listarUsuarios, obtenerTarea,
} from '../../services/api'
import { ahora, fechaHora } from '../../utils'
import '../allianz/tablero.css'
import './detalle.css'


// V-04 a V-07 · Detalle de tarea (Allianz): Resumen, Brief y archivos, Seguimiento y Comunicación.
export default function DetalleTareaAllianz() {
  const { id, pestana = '' } = useParams()
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const [tarea, setTarea] = useState(null)
  const [error, setError] = useState('')
  const [usuarios, setUsuarios] = useState([])
  const [areas, setAreas] = useState([])
  const [tipos, setTipos] = useState([])
  const [jefes, setJefes] = useState([])
  const [responsables, setResponsables] = useState([])
  const [sinLeer, setSinLeer] = useState(0)
  const [comentarioCierre, setComentarioCierre] = useState('')
  const [modal, setModal] = useState(null)
  const base = `/allianz/tareas/${id}`

  const recargar = useCallback(() => obtenerTarea(id).then(setTarea).catch((e) => setError(e.message)), [id])
  useEffect(() => {
    recargar()
    listarUsuarios().then(setUsuarios)
    listarAreas().then(setAreas)
    listarTiposEntregable().then(setTipos)
    listarJefesArea().then(setJefes)
    listarResponsablesAgencia().then(setResponsables)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [recargar, usuario.rol])

  const cerrar = useCallback(() => setModal(null), [])

  if (error) {
    return (
      <div className="vacio vacio--tablero">
        <strong>No encontramos la tarea {id}</strong>
        <p>{error}</p>
        <Link className="btn btn--primario" to="/allianz/tablero">Volver al tablero</Link>
      </div>
    )
  }
  if (!tarea || !usuarios.length) return <p className="cargando" role="status">Cargando tarea…</p>

  const u = (uid) => usuarios.find((x) => x.id === uid)
  const nombreDe = (uid) => u(uid)?.nombre ?? ''
  const cargoDe = (uid) => u(uid)?.cargo ?? ''
  const rolDe = (uid) => (u(uid)?.rol === 'agencia' ? 'agencia' : 'allianz')
  const areaNombre = areas.find((a) => a.prefijo === tarea.area)?.nombre ?? tarea.area
  const horasTotales = tipos.find((t) => t.nombre === tarea.tipo)?.horasEntrega ?? 120
  const ultima = tarea.entregas.at(-1)
  const enRevision = tarea.estado === 'en_revision' && Boolean(ultima)
  const cerrada = ['finalizado', 'cancelada'].includes(tarea.estado)
  const revisionVigente = tarea.revision && tarea.revision.version === ultima?.version ? tarea.revision : null

  const opciones = cerrada ? [] : [
    { texto: 'Cambiar prioridad', accion: () => setModal({ tipo: 'prioridad' }) },
    { texto: 'Duplicar tarea', accion: () => setModal({ tipo: 'duplicar' }) },
    { texto: 'Cancelar tarea', peligro: true, accion: () => setModal({ tipo: 'cancelar' }) },
  ]
  const actualizada = () => { recargar(); setModal(null) }

  const estadoRevision = cerrada ? null : enRevision ? {
    texto: revisionVigente
      ? (revisionVigente.estado === 'pendiente'
        ? `v${ultima.version} enviada a ${nombreDe(revisionVigente.jefe)} el ${fechaHora(revisionVigente.enviadaEn)}. Cuando responda, ${nombreDe(tarea.responsableAllianz)} consolida la respuesta para la agencia.`
        : `${nombreDe(revisionVigente.jefe)} respondió sobre v${ultima.version}: ${revisionVigente.estado === 'visto_bueno' ? 'visto bueno' : 'ajustes sugeridos'}. ${nombreDe(tarea.responsableAllianz)} consolida la respuesta para la agencia.`)
      : `v${ultima.version} recibida. ${nombreDe(tarea.responsableAllianz)} debe coordinar la revisión del Jefe de área y consolidar la respuesta a la agencia.`,
    pie: 'En revisión · Sin aprobación final ni cierre',
  } : {
    texto: ultima ? `La agencia trabaja sobre la ronda de ajuste ${tarea.ronda}.` : 'La agencia aún no ha cargado la primera entrega.',
    pie: 'Sin entrega pendiente de revisión',
  }

  let contenido
  if (pestana === 'brief') {
    contenido = <BriefArchivos tarea={tarea} nombreDe={nombreDe} />
  } else if (pestana === 'seguimiento') {
    contenido = <Seguimiento tarea={tarea} estadoRevision={estadoRevision} />
  } else if (pestana === 'comunicacion') {
    contenido = (
      <div className="detalle-columnas">
        <div className="detalle-columnas__principal">
          <Chat tarea={tarea} nombreDe={nombreDe} rolDe={rolDe} lado="allianz" destinatario="la agencia"
            alEnviar={async (texto, adjuntos) => { await enviarMensaje(tarea.id, texto, adjuntos, usuario.id); await recargar() }} />
        </div>
        <aside className="detalle-columnas__lateral">
          <NotasJefe tarea={tarea} nombreDe={nombreDe} cargoDe={cargoDe} />
          <NotasInternas tarea={tarea} nombreDe={nombreDe} cargoDe={cargoDe}
            alAgregar={async (texto) => { await agregarNotaInterna(tarea.id, texto, usuario.id); await recargar() }} />
          <DocumentosChat tarea={tarea} nombreDe={nombreDe} />
        </aside>
      </div>
    )
  } else {
    contenido = (
      <div className="detalle-columnas">
        <div className="detalle-columnas__principal">
          <InfoGeneral tarea={tarea} areaNombre={areaNombre} nombreDe={nombreDe} />
          <TiempoSla tarea={tarea} horasTotales={horasTotales} />
        </div>
        <aside className="detalle-columnas__lateral">
          {tarea.estado === 'finalizado' ? (
            <section className="tarjeta" aria-labelledby="cierre">
              <h2 id="cierre" className="tarjeta__titulo">Tarea cerrada</h2>
              <p>Entrega v{ultima?.version} aprobada{tarea.cierre && ` el ${fechaHora(tarea.cierre.fecha)} por ${nombreDe(tarea.cierre.por)}`}. El material está disponible para el solicitante.</p>
              {tarea.cierre?.comentario && <p className="texto-sec">Comentario para el solicitante: «{tarea.cierre.comentario}»</p>}
            </section>
          ) : tarea.estado === 'rechazada' ? (
            <section className="tarjeta" aria-labelledby="rechazada">
              <h2 id="rechazada" className="tarjeta__titulo">Rechazada por la agencia</h2>
              <p>{fechaHora(tarea.rechazo?.fecha)} · {nombreDe(tarea.rechazo?.por)}</p>
              <p className="texto-sec">Causa: {tarea.rechazo?.causa}</p>
              <p className="texto-pequeno">El SLA no se inició. Puedes duplicar la tarea con el brief corregido o cancelarla desde Opciones.</p>
            </section>
          ) : tarea.estado === 'cancelada' ? (
            <section className="tarjeta" aria-labelledby="cancelada">
              <h2 id="cancelada" className="tarjeta__titulo">Tarea cancelada</h2>
              <p>{fechaHora(tarea.canceladaEn)} · {nombreDe(tarea.canceladaPor)}</p>
              <p className="texto-sec">Motivo: {tarea.motivoCancelacion}</p>
            </section>
          ) : (
            <>
              <section className="tarjeta acciones-admin" aria-labelledby="acciones">
                <h2 id="acciones" className="tarjeta__titulo">Acciones del administrador</h2>
                <p className="texto-sec">{enRevision ? `Revisa la entrega v${ultima.version} antes de definir el siguiente paso.` : 'Las acciones de revisión se habilitan cuando la agencia carga una entrega.'}</p>
                <h3 className="subtitulo-tarjeta">Revisión interna</h3>
                {revisionVigente ? (
                  revisionVigente.estado === 'pendiente'
                    ? <p className="alerta alerta--info">Enviada a {nombreDe(revisionVigente.jefe)} el {fechaHora(revisionVigente.enviadaEn)} · Pendiente de respuesta</p>
                    : <p className="alerta alerta--info"><span>{nombreDe(revisionVigente.jefe)} respondió el {fechaHora(revisionVigente.respondidaEn)} · {revisionVigente.estado === 'visto_bueno' ? 'Visto bueno' : 'Ajustes sugeridos'}. Sus notas están en <Link to={`${base}/comunicacion`}>Comunicación</Link>.</span></p>
                ) : (
                  <Boton bloque disabled={!enRevision || !jefes.length} onClick={() => setModal({ tipo: 'jefe' })}>Enviar tarea al Jefe de área para revisión</Boton>
                )}
                <h3 className="subtitulo-tarjeta">Ajustes a la agencia</h3>
                <p className="texto-sec">Reúne los comentarios Allianz en un solo paquete y clasifica la causa del ajuste.</p>
                <Boton variante="secundario" bloque disabled={!enRevision} onClick={() => navegar(`${base}/consolidar`)}>Consolidar observaciones y solicitar ajustes a la agencia</Boton>
                {tarea.rondas.length > 0 && (
                  <p className="texto-pequeno">Consulta los paquetes de las rondas de ajuste {tarea.rondas.map((r) => r.numero).join(', ').replace(/, (?=[^,]*$)/, ' y ')} en <Link to={`${base}/comunicacion`}>Comunicación</Link>.</p>
                )}
              </section>
              <section className="tarjeta acciones-admin" aria-labelledby="aprobacion">
                <h2 id="aprobacion" className="tarjeta__titulo">Aprobación y cierre</h2>
                <div className="campo">
                  <label className="campo__etiqueta" htmlFor="comentario-cierre">Comentario de cierre para el solicitante</label>
                  <input id="comentario-cierre" className="campo__input" placeholder="Escribe el resumen de la entrega (opcional)" value={comentarioCierre} onChange={(e) => setComentarioCierre(e.target.value)} />
                  <p className="campo__ayuda">El comentario se enviará al solicitante al cerrar la tarea. La entrega aún no ha sido aprobada.</p>
                </div>
                <Boton variante="secundario" bloque disabled={!enRevision} onClick={() => setModal({ tipo: 'aprobar' })}>Aprobar entrega y cerrar tarea</Boton>
              </section>
            </>
          )}
        </aside>
      </div>
    )
  }

  return (
    <>
      <CabeceraTarea tarea={tarea} areaNombre={areaNombre} base={base} volverA="/allianz/tablero" sinLeer={sinLeer} opciones={opciones} />
      <div className="detalle-panel">{contenido}</div>
      <Pie izquierda="Allianz · Seguimiento de producción audiovisual" derecha={`Actualizado: ${fechaHora(ahora())}`} />

      {modal?.tipo === 'jefe' && (
        <ModalEnviarJefe tarea={tarea} jefes={jefes} usuarioId={usuario.id} alCerrar={cerrar}
          alEnviar={(_, jefe) => { recargar(); setModal({ tipo: 'enviada', jefe }) }} />
      )}
      {modal?.tipo === 'enviada' && (
        <ModalExito titulo="Tarea enviada al Jefe de área" textoBoton="Ver seguimiento"
          alCerrar={() => { setModal(null); navegar(`${base}/seguimiento`) }}
          accionSecundaria={<Boton variante="secundario" onClick={() => { setModal(null); navegar(base) }}>Volver al resumen</Boton>}>
          <p>{modal.jefe.nombre} recibió {tarea.id} en su bandeja. Sus notas serán privadas y llegarán a ti para consolidarlas en un único paquete por ronda de ajuste.</p>
        </ModalExito>
      )}
      {modal?.tipo === 'aprobar' && (
        <ModalAprobar tarea={tarea} areaNombre={areaNombre} comentarioInicial={comentarioCierre} usuarioId={usuario.id} alCerrar={cerrar}
          alAprobar={(t) => { setTarea(t); setModal({ tipo: 'aprobada' }) }} />
      )}
      {modal?.tipo === 'aprobada' && (
        <ModalExito titulo="Tarea cerrada" alCerrar={cerrar}>
          <p>{tarea.id} quedó Finalizada. El solicitante ya puede descargar la entrega v{ultima?.version}.</p>
        </ModalExito>
      )}
      {modal?.tipo === 'prioridad' && <ModalCambiarPrioridad tarea={tarea} alCerrar={cerrar} alGuardar={actualizada} />}
      {modal?.tipo === 'cancelar' && <ModalCancelarTarea tarea={tarea} usuarioId={usuario.id} alCerrar={cerrar} alGuardar={actualizada} />}
      {modal?.tipo === 'duplicar' && (
        <ModalTarea base={tarea} tipos={tipos} areas={areas} responsables={responsables} usuarioId={usuario.id} alCerrar={cerrar}
          alGuardar={(t) => setModal({ tipo: 'duplicada', nueva: t })} />
      )}
      {modal?.tipo === 'duplicada' && (
        <ModalExito titulo="Tarea duplicada" alCerrar={cerrar}
          accionSecundaria={<Boton variante="secundario" onClick={() => { setModal(null); navegar(`/allianz/tareas/${modal.nueva.id}`) }}>Ver la copia</Boton>}>
          <p>Se creó <strong>{modal.nueva.id}</strong> · {modal.nueva.nombre} como una tarea nueva.</p>
          <p className="texto-sec">La tarea original no cambió. La copia empieza en «Por aceptar».</p>
        </ModalExito>
      )}
    </>
  )
}

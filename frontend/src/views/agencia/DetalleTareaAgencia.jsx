import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import { ModalExito } from '../../components/Modal'
import { EtiquetaEstado } from '../../components/Etiquetas'
import CabeceraTarea from '../../components/detalle/CabeceraTarea'
import InfoGeneral from '../../components/detalle/InfoGeneral'
import TiempoSla from '../../components/detalle/TiempoSla'
import BriefArchivos, { BotonDescarga, UltimaEntrega } from '../../components/detalle/BriefArchivos'
import Seguimiento from '../../components/detalle/Seguimiento'
import { Chat, DocumentosChat } from '../../components/detalle/Comunicacion'
import { ModalPausarSla, ModalRechazarTarea } from '../../components/detalle/ModalMotivo'
import NuevaVersion from './NuevaVersion'
import { useSesion } from '../../auth/SesionContext'
import {
  aceptarTarea, cambiarEstado, contarNoLeidas, enviarMensaje, horasEnPausa, listarAreas, listarTiposEntregable,
  listarUsuarios, obtenerTarea, pausarSla, reanudarSla, rechazarTarea, subirEntrega,
} from '../../services/api'
import { CAUSAS_AJUSTE, ESTADOS, NOMBRE_AGENCIA } from '../../data/catalogos'
import { ahora, fechaCorta, fechaHora, horasEntre } from '../../utils'
import '../allianz/tablero.css'
import '../allianz/detalle.css'
import './agencia.css'

const CLIENTE = 'Cliente Allianz'
// Eventos internos de Allianz que la agencia no ve.
const INTERNOS = [/^Enviada al Jefe de área/, /^Revisión del Jefe de área/, /^Aprobación parcial/]
const TRANSICIONES = [
  ['inicio', 'en_proceso', 'Al iniciar la producción'],
  ['en_proceso', 'en_revision', 'Al enviar una entrega'],
  ['correccion', 'en_revision', 'Al enviar la versión corregida'],
]

// V-12 a V-15 · Detalle de tarea (Agencia): Resumen, Brief y entregables, Seguimiento y Comunicación.
export default function DetalleTareaAgencia() {
  const { id, pestana = '' } = useParams()
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const [tarea, setTarea] = useState(null)
  const [error, setError] = useState('')
  const [usuarios, setUsuarios] = useState([])
  const [areas, setAreas] = useState([])
  const [tipos, setTipos] = useState([])
  const [sinLeer, setSinLeer] = useState(0)
  const [modal, setModal] = useState(null)
  const [cambiando, setCambiando] = useState(false)
  const base = `/agencia/tareas/${id}`

  const recargar = useCallback(() => obtenerTarea(id).then(setTarea).catch((e) => setError(e.message)), [id])
  useEffect(() => {
    recargar()
    listarUsuarios().then(setUsuarios)
    listarAreas().then(setAreas)
    listarTiposEntregable().then(setTipos)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [recargar, usuario.rol])
  const cerrar = useCallback(() => setModal(null), [])

  if (error) {
    return (
      <div className="vacio vacio--tablero">
        <strong>No encontramos la tarea {id}</strong>
        <p>{error}</p>
        <Link className="btn btn--primario" to="/agencia/tablero">Volver al tablero</Link>
      </div>
    )
  }
  if (!tarea || !usuarios.length) return <p className="cargando" role="status">Cargando tarea…</p>

  // La agencia ve a Allianz como un único cliente: nunca los nombres de sus usuarios.
  const u = (uid) => usuarios.find((x) => x.id === uid)
  const rolDe = (uid) => (u(uid)?.rol === 'agencia' ? 'agencia' : 'allianz')
  const nombreDe = (uid) => (rolDe(uid) === 'agencia' ? u(uid)?.nombre ?? '' : CLIENTE)
  const nombresAllianz = usuarios.filter((x) => x.rol !== 'agencia').map((x) => x.nombre)
  const anonimizar = (texto) => nombresAllianz.reduce((t, n) => t.replaceAll(n, CLIENTE), texto)
  const vista = {
    ...tarea,
    eventos: tarea.eventos.filter((e) => !INTERNOS.some((r) => r.test(e.titulo))).map((e) => ({ ...e, detalle: anonimizar(e.detalle) })),
  }

  const areaNombre = areas.find((a) => a.prefijo === tarea.area)?.nombre ?? tarea.area
  const horasTotales = tipos.find((t) => t.nombre === tarea.tipo)?.horasEntrega ?? 120
  const ultima = tarea.entregas.at(-1)
  const aceptada = Boolean(tarea.aceptadaEn)
  const abierta = !['finalizado', 'cancelada', 'rechazada'].includes(tarea.estado)
  const puedePausar = aceptada && abierta
  const corte = tarea.corteSla ?? ahora()
  const usadas = aceptada ? Math.min(Math.max(0, horasEntre(tarea.aceptadaEn, corte) - horasEnPausa(tarea, corte)), horasTotales) : 0

  const ejecutar = async (promesa, siguiente) => { const t = await promesa; setTarea(t); setModal(siguiente) ; return t }
  const botonPausa = puedePausar && (tarea.pausa
    ? <Boton variante="secundario" onClick={() => ejecutar(reanudarSla(tarea.id, usuario.id), { tipo: 'reanudada' })}>Reanudar SLA</Boton>
    : <Boton variante="secundario" onClick={() => setModal({ tipo: 'pausar' })}>Pausar SLA</Boton>)

  const estadoRevision = tarea.estado === 'en_revision' && ultima ? {
    texto: `${CLIENTE} recibió la entrega v${ultima.version}. Espera su respuesta o consulta el chat compartido.`,
    pie: `SLA ${tarea.pausa ? 'en pausa' : 'activo'}: ${usadas} h / ${horasTotales} h · ${Math.round((usadas / horasTotales) * 100)} % consumido · Sin cierre de tarea.`,
  } : abierta && aceptada ? {
    texto: ultima ? `Trabajas sobre la ronda de ajuste ${tarea.ronda}. Envía la nueva versión en Brief y entregables.` : 'Aún no has enviado la primera entrega.',
    pie: 'Sin entrega pendiente de revisión',
  } : null

  let contenido
  if (pestana === 'brief') {
    contenido = <BriefArchivos tarea={tarea} nombreDe={nombreDe}
      cargaNueva={<NuevaVersion tarea={tarea} alEnviar={(datos) => ejecutar(subirEntrega(tarea.id, datos, usuario.id), { tipo: 'version' })} />} />
  } else if (pestana === 'seguimiento') {
    contenido = <Seguimiento tarea={vista} estadoRevision={estadoRevision} />
  } else if (pestana === 'comunicacion') {
    contenido = (
      <div className="detalle-columnas">
        <div className="detalle-columnas__principal">
          <Chat tarea={tarea} nombreDe={nombreDe} rolDe={rolDe} lado="agencia" destinatario={CLIENTE}
            alEnviar={async (texto, adjuntos) => { await enviarMensaje(tarea.id, texto, adjuntos, usuario.id); await recargar() }} />
        </div>
        <aside className="detalle-columnas__lateral">
          <DocumentosChat tarea={tarea} nombreDe={nombreDe} />
        </aside>
      </div>
    )
  } else if (tarea.estado === 'por_aceptar' || (tarea.estado === 'rechazada' && !aceptada)) {
    const ultimoEvento = vista.eventos.at(-1)
    contenido = (
      <div className="detalle-columnas">
        <div className="detalle-columnas__principal">
          <InfoGeneral tarea={tarea} areaNombre={areaNombre} nombreDe={nombreDe} />
          <TiempoSla tarea={tarea} horasTotales={horasTotales} />
          <section className="tarjeta" aria-labelledby="actividad">
            <h2 id="actividad" className="tarjeta__titulo">Actividad de la tarea</h2>
            <p className="texto-pequeno">{fechaHora(ultimoEvento.fecha)}</p>
            <p><strong>{ultimoEvento.titulo}</strong></p>
            <p className="texto-sec">{tarea.estado === 'rechazada' ? ultimoEvento.detalle : `${CLIENTE} compartió el brief original. Aún no hay rondas de ajuste, entregables ni mensajes.`}</p>
          </section>
        </div>
        <aside className="detalle-columnas__lateral">
          {tarea.estado === 'rechazada' ? (
            <section className="tarjeta" aria-labelledby="rechazada">
              <h2 id="rechazada" className="tarjeta__titulo">Tarea rechazada</h2>
              <p>{fechaHora(tarea.rechazo?.fecha)} · {nombreDe(tarea.rechazo?.por)}</p>
              <p className="texto-sec">Causa informada a {CLIENTE}: {tarea.rechazo?.causa}</p>
              <p className="texto-pequeno">El SLA no se inició.</p>
            </section>
          ) : (
            <section className="tarjeta" aria-labelledby="aceptar">
              <h2 id="aceptar" className="tarjeta__titulo">Aceptar o rechazar tarea</h2>
              <div className="alerta alerta--info aviso-sla" role="note">
                <strong>Pendiente de aceptación</strong>
                <p>Revisa el brief y la fecha límite antes de confirmar la asignación a {NOMBRE_AGENCIA}.</p>
              </div>
              <Boton bloque cargando={cambiando} textoCargando="Aceptando…"
                onClick={async () => { setCambiando(true); await ejecutar(aceptarTarea(tarea.id, usuario.id), { tipo: 'aceptada' }); setCambiando(false) }}>Aceptar tarea</Boton>
              <p className="texto-pequeno">Al aceptar, la tarea pasa a Inicio y comienza el SLA de {horasTotales} h.</p>
              <Boton variante="secundario" bloque onClick={() => setModal({ tipo: 'rechazar' })}>Rechazar tarea</Boton>
              <p className="texto-pequeno">El rechazo requiere una causa obligatoria para {CLIENTE}.</p>
            </section>
          )}
          <section className="tarjeta" aria-labelledby="doc-original">
            <h2 id="doc-original" className="tarjeta__titulo">Documento original adjunto</h2>
            {tarea.brief ? (
              <>
                <p><strong>{tarea.brief.nombre}</strong></p>
                <p className="texto-pequeno">{tarea.brief.tipo} · {tarea.brief.tamano} · {fechaHora(tarea.fechaCreacion)} · {CLIENTE}</p>
                <BotonDescarga nombre={tarea.brief.nombre} texto="Descargar documento original" />
              </>
            ) : <p className="texto-sec">La tarea se creó sin documento de apoyo.</p>}
          </section>
          <section className="tarjeta" aria-labelledby="requerimiento">
            <h2 id="requerimiento" className="tarjeta__titulo">Requerimiento inicial</h2>
            <p>{tarea.descripcion}</p>
            <p className="texto-sec">{tarea.objetivo}</p>
          </section>
        </aside>
      </div>
    )
  } else {
    const ronda = tarea.rondas.find((r) => r.numero === tarea.ronda)
    contenido = (
      <div className="detalle-columnas">
        <div className="detalle-columnas__principal">
          <InfoGeneral tarea={tarea} areaNombre={areaNombre} nombreDe={nombreDe} />
          <TiempoSla tarea={tarea} horasTotales={horasTotales} />
          <UltimaEntrega tarea={tarea} />
        </div>
        <aside className="detalle-columnas__lateral">
          {tarea.estado === 'finalizado' ? (
            <section className="tarjeta" aria-labelledby="cierre">
              <h2 id="cierre" className="tarjeta__titulo">Tarea cerrada</h2>
              <p>{CLIENTE} aprobó la entrega v{ultima?.version}{tarea.cierre && ` el ${fechaHora(tarea.cierre.fecha)}`}. La tarea quedó Finalizada.</p>
            </section>
          ) : tarea.estado === 'cancelada' ? (
            <section className="tarjeta" aria-labelledby="cancelada">
              <h2 id="cancelada" className="tarjeta__titulo">Tarea cancelada</h2>
              <p>{CLIENTE} canceló la tarea el {fechaHora(tarea.canceladaEn)}.</p>
              <p className="texto-sec">Motivo: {tarea.motivoCancelacion}</p>
            </section>
          ) : (
            <>
              <section className="tarjeta" aria-labelledby="estado-tarea">
                <h2 id="estado-tarea" className="tarjeta__titulo">Estado de la tarea</h2>
                <p className="campo__etiqueta">Estado actual</p>
                <p className="estado-actual"><EtiquetaEstado estado={tarea.estado} /></p>
                {tarea.estado === 'inicio' && (
                  <Boton bloque cargando={cambiando} textoCargando="Actualizando…"
                    onClick={async () => { setCambiando(true); await ejecutar(cambiarEstado(tarea.id, 'en_proceso', usuario.id), null); setCambiando(false) }}>
                    Iniciar producción → En proceso
                  </Boton>
                )}
                {['en_proceso', 'correccion'].includes(tarea.estado) && (
                  <>
                    {tarea.estado === 'correccion' && ronda && (
                      <div className="alerta alerta--advertencia aviso-sla" role="note">
                        <strong>Ronda de ajuste {ronda.numero} · {CAUSAS_AJUSTE[ronda.causa]}</strong>
                        <p>{ronda.descripcion}</p>
                      </div>
                    )}
                    <Boton bloque onClick={() => navegar(`${base}/brief`)}>Cargar versión v{(ultima?.version ?? 0) + 1} → En revisión</Boton>
                  </>
                )}
                {tarea.estado === 'en_revision' && (
                  <div className="alerta alerta--info aviso-sla" role="note">
                    <strong>Esperando respuesta del cliente</strong>
                    <p>{ultima ? `La entrega v${ultima.version} está en revisión.` : 'La entrega está en revisión.'} No hay cambios de estado disponibles para la agencia en este momento.</p>
                  </div>
                )}
                <h3 className="subtitulo-tarjeta">Transiciones de producción</h3>
                <ul className="transiciones">
                  {TRANSICIONES.map(([de, a, cuando]) => (
                    <li key={de} className={de === tarea.estado ? 'transiciones__item--actual' : ''}>
                      {ESTADOS[de]} → {ESTADOS[a]} · {cuando}
                    </li>
                  ))}
                </ul>
                <p className="texto-pequeno">Los cambios solo se habilitan cuando corresponde al estado actual. La aprobación y el cierre corresponden al cliente.</p>
              </section>
              <section className="tarjeta" aria-labelledby="produccion">
                <h2 id="produccion" className="tarjeta__titulo">Tiempo de producción</h2>
                {tarea.pausa ? (
                  <>
                    <div className="alerta alerta--advertencia aviso-sla" role="status">
                      <strong>SLA en pausa desde el {fechaCorta(tarea.pausa.desde)}</strong>
                      <p>Motivo: {tarea.pausa.motivo}</p>
                    </div>
                    <Boton variante="secundario" bloque onClick={() => ejecutar(reanudarSla(tarea.id, usuario.id), { tipo: 'reanudada' })}>Reanudar SLA</Boton>
                    <p className="texto-pequeno">Al reanudar, el SLA continúa desde {usadas} h consumidas.</p>
                  </>
                ) : (
                  <>
                    <p className="texto-sec">Puedes solicitar una pausa indicando un motivo obligatorio. El tiempo no se reinicia.</p>
                    <Boton variante="secundario" bloque disabled={!puedePausar} onClick={() => setModal({ tipo: 'pausar' })}>Pausar SLA</Boton>
                    <p className="texto-pequeno">SLA activo hasta confirmar la pausa.</p>
                  </>
                )}
              </section>
            </>
          )}
        </aside>
      </div>
    )
  }

  return (
    <>
      <CabeceraTarea tarea={tarea} areaNombre={areaNombre} base={base} volverA="/agencia/tablero" inicio="/agencia/tablero"
        textoBrief="Brief y entregables" sinLeer={sinLeer} accion={botonPausa} />
      <div className={`detalle-panel detalle-agencia${pestana ? '' : ' detalle-agencia--resumen'}`}>{contenido}</div>
      <Pie izquierda={`${NOMBRE_AGENCIA} · Agencia · Seguimiento de producción audiovisual`} derecha={`Actualizado: ${fechaHora(ahora())}`} />

      {modal?.tipo === 'rechazar' && (
        <ModalRechazarTarea tarea={tarea} accion={(causa) => rechazarTarea(tarea.id, causa, usuario.id)} alCerrar={cerrar}
          alConfirmar={(t) => { setTarea(t); setModal({ tipo: 'rechazada' }) }} />
      )}
      {modal?.tipo === 'pausar' && (
        <ModalPausarSla tarea={tarea} usadas={usadas} horasTotales={horasTotales} accion={(motivo) => pausarSla(tarea.id, motivo, usuario.id)} alCerrar={cerrar}
          alConfirmar={(t) => { setTarea(t); setModal({ tipo: 'pausada' }) }} />
      )}
      {modal?.tipo === 'aceptada' && (
        <ModalExito titulo="Tarea aceptada" alCerrar={cerrar}>
          <p><strong>{tarea.id}</strong> · {tarea.nombre} quedó en Inicio.</p>
          <p className="texto-sec">Comenzó el SLA de {horasTotales} h. Inicia la producción cuando el equipo empiece a trabajar.</p>
        </ModalExito>
      )}
      {modal?.tipo === 'rechazada' && (
        <ModalExito titulo="Tarea rechazada" textoBoton="Volver al tablero" alCerrar={() => navegar('/agencia/tablero')}
          accionSecundaria={<Boton variante="secundario" onClick={cerrar}>Ver la tarea</Boton>}>
          <p>{CLIENTE} recibirá la causa del rechazo de {tarea.id}. El SLA no se inició.</p>
        </ModalExito>
      )}
      {modal?.tipo === 'pausada' && (
        <ModalExito titulo="SLA en pausa" alCerrar={cerrar}>
          <p>El tiempo de {tarea.id} quedó detenido en {usadas} h de {horasTotales} h. Se conservará al reanudar.</p>
        </ModalExito>
      )}
      {modal?.tipo === 'reanudada' && (
        <ModalExito titulo="SLA reanudado" alCerrar={cerrar}>
          <p>El tiempo de {tarea.id} continúa desde {usadas} h de {horasTotales} h.</p>
        </ModalExito>
      )}
      {modal?.tipo === 'version' && (
        <ModalExito titulo={`Versión v${ultima?.version} enviada`} textoBoton="Ver resumen" alCerrar={() => { setModal(null); navegar(base) }}
          accionSecundaria={<Boton variante="secundario" onClick={cerrar}>Seguir aquí</Boton>}>
          <p>{ultima?.archivo} quedó en el historial como v{ultima?.version}. La tarea pasó a En revisión y {CLIENTE} ya puede revisarla.</p>
        </ModalExito>
      )}
    </>
  )
}

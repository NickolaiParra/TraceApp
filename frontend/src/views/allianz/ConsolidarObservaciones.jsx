import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import Icono from '../../components/Icono'
import { ModalExito } from '../../components/Modal'
import CabeceraTarea from '../../components/detalle/CabeceraTarea'
import { useSesion } from '../../auth/SesionContext'
import { CAUSAS_AJUSTE, NOMBRE_AGENCIA } from '../../data/catalogos'
import {
  contarNoLeidas, guardarBorradorAjustes, listarAreas, listarTiposEntregable, listarUsuarios, obtenerTarea, solicitarAjustes,
} from '../../services/api'
import { ahora, fechaCorta, fechaHora, horasEntre } from '../../utils'
import './tablero.css'
import './detalle.css'
import './consolidar.css'

const MAX_MB = 250

function Archivo({ a, accion, nota }) {
  return (
    <div className="archivo archivo--compacto">
      <span className="archivo__icono" aria-hidden="true">▤</span>
      <div className="archivo__datos"><strong>{a.nombre}</strong><span>{a.tamano} · {a.tipo}{nota && ` · ${nota}`}</span></div>
      {accion}
    </div>
  )
}

// V-08 · Consolidar observaciones y solicitar ajustes a la agencia
export default function ConsolidarObservaciones() {
  const { id } = useParams()
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const archivo = useRef(null)
  const [tarea, setTarea] = useState(null)
  const [error, setError] = useState('')
  const [usuarios, setUsuarios] = useState([])
  const [areas, setAreas] = useState([])
  const [tipos, setTipos] = useState([])
  const [sinLeer, setSinLeer] = useState(0)
  const [causa, setCausa] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [adjuntos, setAdjuntos] = useState([])
  const [errorArchivo, setErrorArchivo] = useState('')
  const [guardado, setGuardado] = useState(null)
  const [accion, setAccion] = useState('')
  const [enviada, setEnviada] = useState(null)
  const base = `/allianz/tareas/${id}`

  useEffect(() => {
    obtenerTarea(id).then((t) => {
      setTarea(t)
      if (t.borrador) {
        setCausa(t.borrador.causa); setMensaje(t.borrador.mensaje); setAdjuntos(t.borrador.adjuntos); setGuardado(t.borrador.guardadoEn)
      }
    }).catch((e) => setError(e.message))
    listarUsuarios().then(setUsuarios)
    listarAreas().then(setAreas)
    listarTiposEntregable().then(setTipos)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [id, usuario.rol])

  const observaciones = useMemo(() => (mensaje.match(/^\s*\d+[.)]/gm) ?? []).length || (mensaje.trim() ? 1 : 0), [mensaje])

  if (error) {
    return (
      <div className="vacio vacio--tablero">
        <strong>No encontramos la tarea {id}</strong>
        <p>{error}</p>
        <Link className="btn btn--primario" to="/allianz/tablero">Volver al tablero</Link>
      </div>
    )
  }
  if (!tarea || !usuarios.length) return <p className="cargando" role="status">Cargando…</p>

  const nombreDe = (uid) => usuarios.find((u) => u.id === uid)?.nombre ?? ''
  const areaNombre = areas.find((a) => a.prefijo === tarea.area)?.nombre ?? tarea.area
  const ultima = tarea.entregas.at(-1)
  const disponible = tarea.estado === 'en_revision' && ultima

  if (!disponible && !enviada) {
    return (
      <>
        <CabeceraTarea tarea={tarea} areaNombre={areaNombre} base={base} volverA={base} textoVolver="Volver al detalle" sinLeer={sinLeer} seccion="Consolidar observaciones" />
        <div className="vacio vacio--tablero">
          <strong>No hay una entrega en revisión</strong>
          <p>Los ajustes se consolidan sobre la entrega vigente cuando la tarea está En revisión.</p>
          <Link className="btn btn--primario" to={base}>Volver al detalle</Link>
        </div>
      </>
    )
  }

  const valido = causa && mensaje.trim()
  const horas = tipos.find((t) => t.nombre === tarea.tipo)?.horasEntrega ?? 120
  const usadas = tarea.aceptadaEn ? Math.min(horasEntre(tarea.aceptadaEn, tarea.corteSla ?? ahora()), horas) : 0
  const pct = Math.round((usadas / horas) * 100)
  const nivelSla = pct >= 100 ? 'vencida' : pct >= 80 ? 'por_vencer' : 'en_tiempo'

  const adjuntar = (e) => {
    const nuevos = [...e.target.files]
    e.target.value = ''
    if (nuevos.some((f) => f.size > MAX_MB * 1048576)) { setErrorArchivo(`Cada archivo puede pesar hasta ${MAX_MB} MB.`); return }
    setErrorArchivo('')
    setAdjuntos((a) => [...a, ...nuevos.map((f) => ({
      nombre: f.name, tipo: f.name.split('.').pop().toUpperCase(),
      tamano: f.size > 1048576 ? `${(f.size / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(f.size / 1024))} KB`,
    }))])
  }
  const guardar = async () => {
    setAccion('guardar')
    const b = await guardarBorradorAjustes(tarea.id, { causa, mensaje, adjuntos })
    setGuardado(b.guardadoEn); setAccion('')
  }
  const enviar = async () => {
    setAccion('enviar')
    try {
      const t = await solicitarAjustes(tarea.id, { causa, mensaje, adjuntos }, usuario.id)
      setEnviada({ ronda: tarea.ronda, nueva: t.ronda })
      setTarea(t)
    } catch (e) {
      setErrorArchivo(e.message)
    }
    setAccion('')
  }

  return (
    <>
      <CabeceraTarea tarea={tarea} areaNombre={areaNombre} base={base} volverA={base} textoVolver="Volver al detalle" sinLeer={sinLeer} seccion="Consolidar observaciones" />

      <div className="consolidar">
        <div className="consolidar__titulo">
          <div>
            <h2>Consolidar observaciones y solicitar ajustes a la agencia</h2>
            <p className="texto-sec">Prepara un único paquete sobre v{ultima?.version}. La Ronda de ajuste {tarea.ronda + 1} solo se abrirá al enviar la solicitud a la agencia.</p>
          </div>
          <span className="etiqueta etiqueta--borrador" role="status">{enviada ? 'Enviado' : guardado ? `Borrador guardado · ${fechaCorta(guardado)}` : 'Borrador · Sin enviar'}</span>
        </div>

        {ultima && (
          <section className="tarjeta resumen-entrega" aria-label="Entrega en revisión">
            <div>
              <p><strong>Ronda de ajuste {enviada ? enviada.ronda : tarea.ronda} · Entrega v{ultima.version} · En revisión</strong></p>
              <p>{ultima.archivo} · {ultima.tamano}</p>
              <p className="texto-pequeno">Cargada: {fechaHora(ultima.fecha)}</p>
            </div>
            <div className="texto-pequeno resumen-entrega__personas">
              <p>Responsable Allianz: {nombreDe(tarea.responsableAllianz)}</p>
              <p>Responsable agencia: {nombreDe(tarea.responsable)}</p>
              <p>Preparado por {usuario.nombre} · {usuario.cargo}</p>
            </div>
            <div className="resumen-entrega__sla">
              <p><strong>Fecha límite: {fechaHora(tarea.fechaLimite)}</strong></p>
              <p className={`texto-pequeno sla--${nivelSla}`}>{usadas} h de {horas} h · {pct} % · Quedan {horas - usadas} h</p>
              <div className={`sla-medidor sla-medidor--${nivelSla}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Tiempo SLA consumido"><span style={{ width: `${pct}%` }} /></div>
            </div>
          </section>
        )}

        <div className="detalle-columnas">
          <div className="detalle-columnas__principal">
            <section className="tarjeta" aria-labelledby="solicitud">
              <h2 id="solicitud" className="tarjeta__titulo">Solicitud consolidada</h2>
              <fieldset className="opciones opciones--causa">
                <legend>Causa del ajuste *</legend>
                {Object.entries(CAUSAS_AJUSTE).map(([clave, texto]) => (
                  <label key={clave} className="opcion">
                    <input type="radio" name="causa" value={clave} checked={causa === clave} onChange={() => setCausa(clave)} />
                    <span>{texto}</span>
                  </label>
                ))}
              </fieldset>
              <div className="campo">
                <label className="campo__etiqueta" htmlFor="mensaje-paquete">Mensaje para la agencia *</label>
                <textarea id="mensaje-paquete" className="campo__input campo__input--area consolidar__mensaje" rows={9}
                  placeholder={'Sobre la entrega, ajustar:\n\n1. Primera observación\n2. Segunda observación'}
                  value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
                <p className="campo__ayuda">Numera cada observación (1., 2., …). Reúne aquí los comentarios de Allianz y del Jefe de área.</p>
              </div>
            </section>
            <section className="tarjeta" aria-labelledby="adjuntos-paquete">
              <h2 id="adjuntos-paquete" className="tarjeta__titulo">Adjuntos del paquete</h2>
              {adjuntos.length ? adjuntos.map((a, i) => (
                <Archivo key={i} a={a} nota="Nuevo · Sin enviar"
                  accion={<button type="button" className="btn btn--enlace" onClick={() => setAdjuntos(adjuntos.filter((_, j) => j !== i))} aria-label={`Quitar ${a.nombre}`}>Quitar</button>} />
              )) : <p className="texto-sec">Sin adjuntos. Puedes añadir capturas o documentos con las observaciones.</p>}
              {errorArchivo && <p className="campo__mensaje" role="alert">{errorArchivo}</p>}
              <input ref={archivo} type="file" multiple hidden onChange={adjuntar} />
              <div><Boton variante="secundario" tamano="sm" onClick={() => archivo.current.click()}>Añadir archivos</Boton></div>
            </section>
          </div>

          <aside className="detalle-columnas__lateral">
            <section className="tarjeta" aria-labelledby="vista-previa">
              <h2 id="vista-previa" className="tarjeta__titulo">Vista previa para la agencia</h2>
              <p className="texto-pequeno">Así se verá el paquete al enviarlo. Aún no se ha compartido.</p>
              <div className="previa__sobre">
                <p><strong>Para: {nombreDe(tarea.responsable)} · Agencia</strong></p>
                <p className="texto-pequeno">De: {usuario.nombre} · {usuario.cargo}</p>
                <p className="texto-pequeno">{tarea.id} · Ajustes sobre v{ultima?.version} · Nueva solicitud</p>
                <p className="previa__resumen">
                  {observaciones} {observaciones === 1 ? 'observación' : 'observaciones'} · {adjuntos.length} {adjuntos.length === 1 ? 'adjunto' : 'adjuntos'}{causa && ` · ${CAUSAS_AJUSTE[causa]}`}
                </p>
              </div>
              <div className="previa__mensaje">
                <p><strong>Ajustes sobre v{ultima?.version} · Ronda de ajuste {tarea.ronda + (enviada ? 0 : 1)}</strong></p>
                {mensaje.trim() ? <p className="previa__texto">{mensaje}</p> : <p className="texto-sec">El mensaje aparecerá aquí mientras lo escribes.</p>}
              </div>
              {adjuntos.map((a, i) => <Archivo key={i} a={a} nota="Nuevo · Sin enviar" />)}
              <p className="previa__nota">Solo se compartirá este mensaje{adjuntos.length ? (adjuntos.length === 1 ? ' y el adjunto seleccionado' : ' y los adjuntos seleccionados') : ''}.</p>
            </section>
          </aside>
        </div>

        <div className="alerta alerta--advertencia consolidar__aviso" role="note">
          <Icono nombre="alerta" tamano={18} />
          <div>
            <p><strong>Al enviar se abrirá la Ronda de ajuste {tarea.ronda + (enviada ? 0 : 1)} y la tarea pasará a Corrección.</strong></p>
            <p>Hasta entonces, {tarea.id} sigue En revisión · Ronda de ajuste {enviada ? enviada.ronda : tarea.ronda} / v{ultima?.version}. Guardar el borrador no envía el paquete ni cambia el estado.</p>
          </div>
        </div>

        <div className="consolidar__acciones">
          <Link to={base} className="btn btn--secundario">Cancelar</Link>
          <div className="consolidar__acciones-der">
            <Boton variante="secundario" disabled={!causa && !mensaje.trim() && !adjuntos.length} cargando={accion === 'guardar'} textoCargando="Guardando…" onClick={guardar}>Guardar borrador</Boton>
            <Boton disabled={!valido || Boolean(enviada)} cargando={accion === 'enviar'} textoCargando="Enviando…" onClick={enviar}>Solicitar ajustes a la agencia</Boton>
          </div>
        </div>
      </div>

      <Pie izquierda="Allianz · Seguimiento de producción audiovisual" derecha={`Corte del detalle: ${fechaHora(ahora())}`} />

      {enviada && (
        <ModalExito titulo="Ajustes solicitados a la agencia" textoBoton="Ver seguimiento"
          alCerrar={() => navegar(`${base}/seguimiento`)}
          accionSecundaria={<Boton variante="secundario" onClick={() => navegar(base)}>Volver al detalle</Boton>}>
          <p>El paquete de observaciones de la Ronda de ajuste {enviada.ronda} se envió a {NOMBRE_AGENCIA}. La tarea pasó a Corrección y se abrió la Ronda de ajuste {enviada.nueva}.</p>
        </ModalExito>
      )}
    </>
  )
}

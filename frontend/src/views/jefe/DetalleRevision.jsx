import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import Modal from '../../components/Modal'
import CabeceraTarea from '../../components/detalle/CabeceraTarea'
import { BotonDescarga } from '../../components/detalle/BriefArchivos'
import { useSesion } from '../../auth/SesionContext'
import { contarNoLeidas, listarAreas, obtenerRevision, responderRevision } from '../../services/api'
import { ahora, fechaHora } from '../../utils'
import { textoRevision } from './BandejaJefe'
import '../allianz/tablero.css'
import '../allianz/detalle.css'
import './jefe.css'

const OPCIONES = [
  ['visto_bueno', 'Dar visto bueno', 'La entrega cumple lo esperado. Allianz decide la aprobación.'],
  ['ajustes', 'Sugerir ajustes', 'Indica qué debe corregir la agencia. El Administrador consolida las notas.'],
]

// V-18 · Detalle de revisión (Jefe de área) y M-13 · Enviar revisión.
export default function DetalleRevision() {
  const { id } = useParams()
  const { usuario } = useSesion()
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [areas, setAreas] = useState([])
  const [sinLeer, setSinLeer] = useState(0)
  const [resultado, setResultado] = useState('')
  const [nota, setNota] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const [enviando, setEnviando] = useState(false)

  const cargar = useCallback(() => obtenerRevision(id, usuario.id).then(setDatos).catch((e) => setError(e.message)), [id, usuario.id])
  useEffect(() => {
    cargar()
    listarAreas().then(setAreas)
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [cargar, usuario.rol])
  const cerrar = useCallback(() => setConfirmar(false), [])

  if (error) {
    return (
      <div className="vacio vacio--tablero">
        <strong>No encontramos la tarea {id}</strong>
        <p>{error}</p>
        <Link className="btn btn--primario" to="/jefe/bandeja">Volver a la bandeja</Link>
      </div>
    )
  }
  if (!datos) return <p className="cargando" role="status">Cargando tarea…</p>

  const { tarea, revision, entrega } = datos
  const pendiente = revision.estado === 'pendiente'
  const areaNombre = areas.find((a) => a.prefijo === tarea.area)?.nombre ?? tarea.area
  const notaObligatoria = resultado === 'ajustes'
  const valida = resultado && (!notaObligatoria || nota.trim())
  const info = [
    ['Área', areaNombre],
    ['Tipo de entregable', tarea.tipo],
    ['Enviada por', 'Allianz'],
    ['Fecha de envío', fechaHora(revision.enviadaEn)],
    ['Fecha límite', fechaHora(tarea.fechaLimite)],
    ['Ronda de ajuste actual', `Ronda de ajuste ${revision.ronda} · Entrega v${revision.version}`],
    ['Tu revisión', pendiente ? 'Pendiente' : textoRevision(revision).split(' · ')[0]],
    [pendiente ? 'Versión a revisar' : 'Versión revisada', `v${revision.version}`],
  ]

  const enviar = async () => {
    setEnviando(true)
    try {
      setDatos(await responderRevision(tarea.id, usuario.id, resultado, nota))
      setConfirmar(false)
    } catch (e) {
      setError(e.message)
    }
    setEnviando(false)
  }

  return (
    <>
      <CabeceraTarea tarea={tarea} areaNombre={areaNombre} base={`/jefe/tareas/${tarea.id}`} volverA="/jefe/bandeja" textoVolver="Volver a la bandeja"
        inicio="/jefe/bandeja" textoInicio="Bandeja" sinLeer={sinLeer} sinPestanas />
      <div className="detalle-panel detalle-columnas detalle-revision">
        <div className="detalle-columnas__principal">
          <section className="tarjeta" aria-labelledby="info-general">
            <h2 id="info-general" className="tarjeta__titulo">Información general</h2>
            <dl className="datos">
              {info.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </section>
          <section className="tarjeta" aria-labelledby="entrega">
            <h2 id="entrega" className="tarjeta__titulo">{pendiente ? 'Entrega para revisión' : 'Entrega revisada'} · v{revision.version}</h2>
            <p>{pendiente ? 'Allianz envió esta entrega para tu revisión. Revisa el archivo y registra tu respuesta.' : (entrega?.resumen ?? entrega?.descripcion)}</p>
            {revision.indicaciones && <p className="alerta alerta--info indicaciones"><strong>Indicaciones de Allianz:</strong> {revision.indicaciones}</p>}
            {entrega ? (
              <div className="archivo">
                <span className="archivo__icono" aria-hidden="true">▤</span>
                <div className="archivo__datos">
                  <strong>{entrega.archivo}</strong>
                  <span>{entrega.tipo} · {entrega.tamano} · Ronda de ajuste {entrega.ronda} · {tarea.estado === 'finalizado' ? 'Aprobada' : 'En revisión'}</span>
                </div>
                <BotonDescarga nombre={entrega.archivo} texto="Ver archivo" />
              </div>
            ) : <p className="texto-sec">La entrega no tiene archivo asociado.</p>}
          </section>
        </div>
        <aside className="detalle-columnas__lateral">
          {pendiente ? (
            <section className="tarjeta tu-revision" aria-labelledby="tu-revision">
              <h2 id="tu-revision" className="tarjeta__titulo">Tu revisión</h2>
              <p className="texto-sec">Tu respuesta queda como nota privada para el Administrador de Allianz. La agencia no la ve.</p>
              <fieldset className="opciones-revision">
                <legend className="sr-only">Tu respuesta</legend>
                {OPCIONES.map(([valor, titulo, ayuda]) => (
                  <label key={valor} className={`opcion-revision ${resultado === valor ? 'opcion-revision--activa' : ''}`}>
                    <input type="radio" name="resultado" value={valor} checked={resultado === valor} onChange={() => setResultado(valor)} />
                    <span><strong>{titulo}</strong><span className="texto-pequeno">{ayuda}</span></span>
                  </label>
                ))}
              </fieldset>
              <div className="campo">
                <label className="campo__etiqueta" htmlFor="nota-privada">Nota privada{notaObligatoria ? ' *' : ' (opcional)'}</label>
                <textarea id="nota-privada" className="campo__input campo__input--area" rows={4} value={nota} onChange={(e) => setNota(e.target.value)}
                  placeholder={notaObligatoria ? 'Ej.: 1. Revisar el contraste del texto. 2. Ajustar la duración final.' : 'Comentario para el Administrador de Allianz'} />
                <p className="campo__ayuda">La nota es obligatoria para sugerir ajustes.</p>
              </div>
              <div className="tu-revision__pie">
                <Boton bloque disabled={!valida} onClick={() => setConfirmar(true)}>Enviar revisión</Boton>
              </div>
            </section>
          ) : (
            <section className="tarjeta" aria-labelledby="revision-enviada">
              <h2 id="revision-enviada" className="tarjeta__titulo">Tu revisión enviada</h2>
              <p className="texto-sec">Esta respuesta ya fue enviada y no se puede editar. Solo la ven Allianz y tú; la agencia no.</p>
              <p className="revision-enviada__meta">
                <span className={`resultado-revision resultado-revision--${revision.estado}`}>{revision.estado === 'visto_bueno' ? 'Visto bueno' : 'Ajustes sugeridos'}</span>
                <span className="texto-pequeno">{fechaHora(revision.respondidaEn)} · Ronda de ajuste {revision.ronda}</span>
              </p>
              {datos.nota && (
                <div className="nota-privada">
                  <h3 className="subtitulo-tarjeta">Nota privada</h3>
                  <p className="notas__texto">{datos.nota.texto}</p>
                </div>
              )}
            </section>
          )}
        </aside>
      </div>
      <Pie izquierda="Allianz · Jefe de área · Seguimiento de producción audiovisual" derecha={`Actualizado: ${fechaHora(ahora())}`} />

      {confirmar && (
        <Modal titulo="Enviar revisión" subtitulo={`${tarea.id} · ${tarea.nombre} · Entrega v${revision.version} · Ronda de ajuste ${revision.ronda}`} alCerrar={cerrar} ancho="sm"
          pie={<>
            <Boton variante="secundario" onClick={cerrar}>Cancelar</Boton>
            <Boton cargando={enviando} textoCargando="Enviando…" onClick={enviar}>Confirmar envío</Boton>
          </>}>
          <div className="alerta alerta--info aviso-revision">
            <strong>Tu respuesta: {resultado === 'visto_bueno' ? 'Dar visto bueno' : 'Sugerir ajustes'}</strong>
            {nota.trim() && <p>Nota privada: {nota.trim()}</p>}
            <p>Una vez enviada, no se puede editar. Solo la verán Allianz y tú; la agencia no.</p>
          </div>
        </Modal>
      )}
    </>
  )
}

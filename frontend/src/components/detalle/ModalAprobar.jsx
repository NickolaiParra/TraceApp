import { useState } from 'react'
import Modal from '../Modal'
import Boton from '../Boton'
import CampoTexto from '../CampoTexto'
import { aprobarTarea } from '../../services/api'
import { fechaHora } from '../../utils'

// M-09 · Aprobar entrega y cerrar tarea
export default function ModalAprobar({ tarea, areaNombre, comentarioInicial = '', usuarioId, alCerrar, alAprobar }) {
  const [comentario, setComentario] = useState(comentarioInicial)
  const [guardando, setGuardando] = useState(false)
  const e = tarea.entregas.at(-1)
  const anteriores = tarea.entregas.slice(0, -1).map((x) => `v${x.version}`).reverse()

  const aprobar = async () => {
    setGuardando(true)
    alAprobar(await aprobarTarea(tarea.id, comentario, usuarioId))
  }

  return (
    <Modal
      titulo="Aprobar entrega y cerrar tarea"
      subtitulo={`${tarea.id} · ${tarea.nombre} · Entrega v${e.version} · Ronda de ajuste ${tarea.ronda}`}
      alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton cargando={guardando} textoCargando="Cerrando…" onClick={aprobar}>Aprobar y cerrar</Boton>
      </>}
    >
      <div className="resumen-tarea">
        <p className="resumen-tarea__etiqueta">Resumen de la entrega</p>
        <dl className="datos datos--linea">
          <div><dt>Archivo</dt><dd>{e.archivo} · {e.tamano}</dd></div>
          <div><dt>Contenido</dt><dd>{e.descripcion}</dd></div>
          <div><dt>Historial</dt><dd>v{e.version}{anteriores.length ? `, vigente sobre ${anteriores.join(' y ')}` : ', única versión'}</dd></div>
          <div><dt>Cargado</dt><dd>{fechaHora(e.fecha).replace(' · ', ', ')}</dd></div>
        </dl>
      </div>
      <div className="alerta alerta--info alerta--bloque">
        <strong>Al aprobar</strong>
        <p>La tarea pasa a Finalizado y se detiene el registro de tiempos.</p>
        <p>El material queda disponible para descarga del solicitante.</p>
        <p>Una tarea cerrada no se puede modificar.</p>
      </div>
      <CampoTexto etiqueta="Comentario para el solicitante (opcional)" placeholder={`Mensaje que verá ${areaNombre} (${tarea.area}) al cerrar la tarea`}
        value={comentario} onChange={(ev) => setComentario(ev.target.value)} />
    </Modal>
  )
}

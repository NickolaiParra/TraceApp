import { useState } from 'react'
import Modal from '../Modal'
import Boton from '../Boton'
import Selector from '../Selector'
import CampoTexto from '../CampoTexto'
import { enviarAJefe } from '../../services/api'
import { idDe } from '../../utils'

// M-07 · Enviar tarea al Jefe de área para revisión
export default function ModalEnviarJefe({ tarea, jefes, usuarioId, alCerrar, alEnviar }) {
  const sugerido = jefes.find((j) => j.area === tarea.area) ?? jefes[0]
  const [jefe, setJefe] = useState(sugerido ? String(sugerido.id) : '')
  const [indicaciones, setIndicaciones] = useState('')
  const [enviando, setEnviando] = useState(false)
  const version = tarea.entregas.at(-1)?.version

  const enviar = async () => {
    setEnviando(true)
    alEnviar(await enviarAJefe(tarea.id, idDe(jefe), indicaciones, usuarioId), jefes.find((j) => j.id === idDe(jefe)))
  }

  return (
    <Modal
      titulo="Enviar tarea al Jefe de área para revisión"
      subtitulo={`${tarea.id} · ${tarea.nombre} · Entrega v${version} · Ronda de ajuste ${tarea.ronda}`}
      alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton disabled={!jefe} cargando={enviando} textoCargando="Enviando…" onClick={enviar}>Enviar a revisión</Boton>
      </>}
    >
      <Selector etiqueta="Jefe de área" placeholder="Selecciona el Jefe de área" value={jefe} onChange={(e) => setJefe(e.target.value)}
        opciones={jefes.map((j) => ({ valor: String(j.id), texto: j.nombre }))} data-autofocus />
      <CampoTexto etiqueta="Indicaciones para el jefe (opcional)" multilinea placeholder="Escribe qué debe validar el jefe en esta entrega"
        value={indicaciones} onChange={(e) => setIndicaciones(e.target.value)} />
      <p className="alerta alerta--info">
        El jefe verá solo esta tarea y la entrega vigente. Sus notas serán privadas y llegarán únicamente al Administrador. No podrá cambiar estados ni hablar con la agencia.
      </p>
    </Modal>
  )
}

import { useState } from 'react'
import Modal from '../Modal'
import Boton from '../Boton'
import CampoTexto from '../CampoTexto'
import { EtiquetaEstado, EtiquetaPrioridad } from '../Etiquetas'
import SelectorPrioridad from './SelectorPrioridad'
import { cambiarPrioridad } from '../../services/api'
import { useSesion } from '../../auth/SesionContext'
import { fecha } from '../../utils'

// M-04 · Cambiar prioridad
export default function ModalCambiarPrioridad({ tarea, alCerrar, alGuardar }) {
  const { usuario } = useSesion()
  const [prioridad, setPrioridad] = useState(tarea.prioridad)
  const [motivo, setMotivo] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const valido = prioridad !== tarea.prioridad && motivo.trim().length > 0

  const guardar = async () => {
    setGuardando(true)
    try {
      alGuardar(await cambiarPrioridad(tarea.id, prioridad, motivo, usuario.id))
    } catch (e) {
      setError(e.message)
      setGuardando(false)
    }
  }

  return (
    <Modal
      titulo="Cambiar prioridad"
      subtitulo="La prioridad define el orden de atención de la agencia."
      alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton disabled={!valido} cargando={guardando} textoCargando="Guardando…" onClick={guardar}>Guardar cambio</Boton>
      </>}
    >
      <div className="resumen-tarea">
        <p className="resumen-tarea__etiqueta">Tarea seleccionada</p>
        <p className="resumen-tarea__nombre"><strong>{tarea.id}</strong> · {tarea.nombre}</p>
        <div className="resumen-tarea__datos">
          <EtiquetaEstado estado={tarea.estado} />
          <span>{tarea.tipo}</span>
          <span>Entrega {fecha(tarea.fechaLimite)}</span>
        </div>
      </div>
      <p className="fila-dato">Prioridad actual <EtiquetaPrioridad prioridad={tarea.prioridad} /></p>
      <SelectorPrioridad leyenda="Nueva prioridad" nombre="nueva-prioridad" valor={prioridad} onChange={setPrioridad} />
      <CampoTexto
        etiqueta="Motivo del cambio (obligatorio)"
        multilinea
        placeholder="Explica por qué cambia la prioridad"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        error={error}
        ayuda="El motivo queda registrado con tu usuario, la fecha y la prioridad anterior."
      />
    </Modal>
  )
}

import { useState } from 'react'
import Modal from '../Modal'
import Boton from '../Boton'
import CampoTexto from '../CampoTexto'
import Icono from '../Icono'
import { EtiquetaEstado } from '../Etiquetas'
import { cancelarTarea } from '../../services/api'
import { fecha } from '../../utils'

// M-16 · Cancelar tarea (borrado lógico)
export default function ModalCancelarTarea({ tarea, usuarioId, alCerrar, alGuardar }) {
  const [motivo, setMotivo] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const confirmar = async () => {
    setGuardando(true)
    try {
      alGuardar(await cancelarTarea(tarea.id, motivo, usuarioId))
    } catch (e) {
      setError(e.message)
      setGuardando(false)
    }
  }

  return (
    <Modal
      titulo="Cancelar tarea"
      subtitulo="Usa esta opción cuando el requerimiento ya no se va a producir."
      alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Volver</Boton>
        <Boton variante="peligro-solido" disabled={!motivo.trim()} cargando={guardando} textoCargando="Cancelando…" onClick={confirmar}>Cancelar tarea</Boton>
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
      <div className="alerta alerta--advertencia" role="note">
        <Icono nombre="alerta" tamano={18} />
        <p>La tarea no se borra: queda en estado «Cancelada» con tu usuario, la fecha y el motivo, y sale del tablero. La agencia deja de verla en su cola y el SLA se detiene. Puedes consultarla filtrando por el estado «Cancelada».</p>
      </div>
      <CampoTexto
        etiqueta="Motivo de la cancelación (obligatorio)"
        multilinea
        placeholder="Ej.: el área solicitante retiró el requerimiento"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        error={error}
      />
    </Modal>
  )
}

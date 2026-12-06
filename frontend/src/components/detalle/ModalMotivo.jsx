import { useState } from 'react'
import Modal from '../Modal'
import Boton from '../Boton'
import CampoTexto from '../CampoTexto'

// Ventana con un motivo obligatorio y un aviso (base de M-11 Rechazar tarea y M-12 Pausar SLA).
function ModalMotivo({ titulo, tarea, texto, etiqueta, placeholder, mensajeVacio, aviso, textoConfirmar, textoCargando, accion, alCerrar, alConfirmar }) {
  const [motivo, setMotivo] = useState('')
  const [tocado, setTocado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const confirmar = async () => {
    setGuardando(true)
    try {
      alConfirmar(await accion(motivo))
    } catch (e) {
      setError(e.message)
      setGuardando(false)
    }
  }

  return (
    <Modal
      titulo={titulo}
      alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton disabled={!motivo.trim()} cargando={guardando} textoCargando={textoCargando} onClick={confirmar}>{textoConfirmar}</Boton>
      </>}
    >
      <p><strong>{tarea.id} · {tarea.nombre}</strong></p>
      <p className="texto-sec">{texto}</p>
      <CampoTexto
        etiqueta={<>{etiqueta} <span aria-hidden="true">*</span></>}
        multilinea
        required
        placeholder={placeholder}
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        onBlur={() => setTocado(true)}
        error={error || (tocado && !motivo.trim() ? mensajeVacio : '')}
      />
      <div className="alerta alerta--info aviso-sla" role="note">
        <strong>{aviso.titulo}</strong>
        <p>{aviso.texto}</p>
      </div>
    </Modal>
  )
}

// M-11 · Rechazar tarea
export function ModalRechazarTarea({ tarea, accion, alCerrar, alConfirmar }) {
  return (
    <ModalMotivo titulo="Rechazar tarea" tarea={tarea}
      texto="Indica la causa para informar a Cliente Allianz. La tarea seguirá Por aceptar hasta confirmar el rechazo."
      etiqueta="Causa de rechazo" placeholder="Ej.: el brief no incluye el guion ni los textos legales"
      mensajeVacio="La causa es obligatoria para rechazar la tarea."
      aviso={{ titulo: 'SLA no iniciado', texto: 'No se iniciará el SLA al rechazar.' }}
      textoConfirmar="Confirmar rechazo" textoCargando="Rechazando…"
      accion={accion} alCerrar={alCerrar} alConfirmar={alConfirmar} />
  )
}

// M-12 · Pausar SLA
export function ModalPausarSla({ tarea, usadas, horasTotales, accion, alCerrar, alConfirmar }) {
  return (
    <ModalMotivo titulo="Pausar SLA" tarea={tarea}
      texto="Indica por qué necesitas pausar el tiempo de la tarea. El SLA continúa activo hasta confirmar la pausa."
      etiqueta="Motivo de pausa" placeholder="Ej.: esperamos el material de marca que debe enviar Allianz"
      mensajeVacio="El motivo es obligatorio para pausar el SLA."
      aviso={{ titulo: `SLA activo · ${usadas} h de ${horasTotales} h`, texto: 'La pausa no reinicia el SLA. Se conservará el tiempo consumido al reanudar.' }}
      textoConfirmar="Guardar pausa" textoCargando="Guardando…"
      accion={accion} alCerrar={alCerrar} alConfirmar={alConfirmar} />
  )
}

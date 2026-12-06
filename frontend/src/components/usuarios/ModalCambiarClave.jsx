import { useState } from 'react'
import Modal from '../Modal'
import Boton from '../Boton'
import CampoTexto from '../CampoTexto'
import Icono from '../Icono'
import { cambiarContrasena } from '../../services/api'

const NADA = () => {}

// Cambiar mi contraseña. Con «obligatorio» aparece al ingresar con una contraseña temporal:
// no se puede cerrar, solo cambiar la contraseña o cerrar sesión.
export default function ModalCambiarClave({ obligatorio = false, alCerrar, alCambiar, alSalir }) {
  const [datos, setDatos] = useState({ actual: '', nueva: '', confirmar: '' })
  const [errores, setErrores] = useState({})
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState(false)

  const set = (campo) => (e) => {
    setDatos((d) => ({ ...d, [campo]: e.target.value }))
    setErrores((x) => ({ ...x, [campo]: undefined }))
  }

  const guardar = async () => {
    if (datos.nueva !== datos.confirmar) {
      setErrores({ confirmar: 'Las contraseñas no coinciden.' })
      return
    }
    setGuardando(true)
    setError('')
    try {
      await cambiarContrasena(datos.actual, datos.nueva)
      alCambiar?.()
      setListo(true)
    } catch (e) {
      setErrores(e.errores ?? {})
      if (!e.errores) setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  if (listo) {
    return (
      <Modal titulo="Contraseña actualizada" ancho="sm" alCerrar={alCerrar}
        pie={<Boton data-autofocus onClick={alCerrar}>Entendido</Boton>}>
        <p>Desde ahora ingresa con tu nueva contraseña.</p>
      </Modal>
    )
  }

  const valido = datos.actual && datos.nueva.length >= 8 && datos.confirmar
  return (
    <Modal titulo={obligatorio ? 'Crea tu contraseña' : 'Cambiar mi contraseña'} ancho="sm"
      subtitulo={obligatorio
        ? 'Ingresaste con una contraseña temporal. Antes de continuar, elige una contraseña personal.'
        : 'Escribe tu contraseña actual y la nueva.'}
      alCerrar={obligatorio ? NADA : alCerrar} sinCerrar={obligatorio}
      pie={<>
        {obligatorio
          ? <Boton variante="secundario" onClick={alSalir}>Cerrar sesión</Boton>
          : <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>}
        <Boton disabled={!valido} cargando={guardando} textoCargando="Guardando…" onClick={guardar}>Guardar contraseña</Boton>
      </>}>
      {error && <p className="alerta alerta--error" role="alert"><Icono nombre="alerta" tamano={18} />{error}</p>}
      <CampoTexto etiqueta={obligatorio ? 'Contraseña temporal *' : 'Contraseña actual *'} tipo="password" value={datos.actual}
        onChange={set('actual')} error={errores.actual} autoComplete="current-password" data-autofocus />
      <CampoTexto etiqueta="Nueva contraseña *" tipo="password" value={datos.nueva} onChange={set('nueva')} error={errores.nueva}
        autoComplete="new-password" ayuda="Mínimo 8 caracteres." />
      <CampoTexto etiqueta="Confirmar nueva contraseña *" tipo="password" value={datos.confirmar} onChange={set('confirmar')}
        error={errores.confirmar} autoComplete="new-password" />
    </Modal>
  )
}

import { useState } from 'react'
import Modal from '../Modal'
import Boton from '../Boton'
import CampoTexto from '../CampoTexto'
import Selector from '../Selector'
import Icono from '../Icono'
import { ROLES } from '../../data/catalogos'
import {
  CLAVE_DEMO, crearArea, crearTipo, crearUsuario, editarArea, editarTipo, editarUsuario, restablecerContrasena,
} from '../../services/api'

const ROLES_CON_AREA = ['revisor', 'solicitante']

// Estado común de los formularios: datos, errores por campo, error general y envío.
function useFormulario(inicial, enviar, alGuardar) {
  const [datos, setDatos] = useState(inicial)
  const [errores, setErrores] = useState({})
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const set = (campo) => (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setDatos((d) => ({ ...d, [campo]: valor }))
    setErrores((x) => ({ ...x, [campo]: undefined }))
  }
  const guardar = async () => {
    setGuardando(true)
    setError('')
    try {
      alGuardar(await enviar(datos))
    } catch (e) {
      setErrores(e.errores ?? {})
      if (!e.errores) setError(e.message)
      setGuardando(false)
    }
  }
  return { datos, setDatos, errores, error, guardando, set, guardar }
}

const AlertaError = ({ texto }) => texto && (
  <p className="alerta alerta--error" role="alert"><Icono nombre="alerta" tamano={18} />{texto}</p>
)

// Restablecer la contraseña de otra cuenta: genera una temporal que se muestra una sola vez.
function RestablecerClave({ usuario }) {
  const [paso, setPaso] = useState('inicio')
  const [temporal, setTemporal] = useState('')
  const [error, setError] = useState('')
  const restablecer = async () => {
    setPaso('cargando')
    setError('')
    try {
      setTemporal(await restablecerContrasena(usuario.id))
      setPaso('listo')
    } catch (e) {
      setError(e.message)
      setPaso('confirmar')
    }
  }
  return (
    <div className="form-rejilla__ancho">
      <p className="campo__etiqueta">Contraseña</p>
      {paso === 'inicio' && (
        <Boton variante="secundario" tamano="sm" onClick={() => setPaso('confirmar')}>Restablecer contraseña</Boton>
      )}
      {(paso === 'confirmar' || paso === 'cargando') && (
        <div className="alerta alerta--advertencia" role="alert">
          <Icono nombre="alerta" tamano={18} />
          <span>
            La contraseña actual de {usuario.nombre} dejará de funcionar y se generará una temporal que deberá cambiar al ingresar.{' '}
            <Boton variante="enlace" cargando={paso === 'cargando'} textoCargando="Generando…" onClick={restablecer}>Sí, restablecer</Boton>{' '}
            <Boton variante="enlace" disabled={paso === 'cargando'} onClick={() => setPaso('inicio')}>Cancelar</Boton>
          </span>
        </div>
      )}
      {paso === 'listo' && (
        <p className="alerta alerta--info" role="status">
          <Icono nombre="check" tamano={18} />
          <span>Contraseña temporal: <strong>{temporal}</strong>. Cópiala ahora y compártela por un canal seguro; no se volverá a mostrar.</span>
        </p>
      )}
      <AlertaError texto={error} />
    </div>
  )
}

// M-17 · Nuevo usuario / Editar usuario
export function ModalUsuario({ usuario, areas, adminId, alCerrar, alGuardar }) {
  const editar = Boolean(usuario)
  const f = useFormulario(
    editar
      ? { nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol, area: usuario.area ?? '', cargo: usuario.cargo, coordinacion: Boolean(usuario.coordinacion) }
      : { nombre: '', correo: '', rol: '', area: '', cargo: '', coordinacion: false },
    (d) => (editar ? editarUsuario(usuario.id, d, adminId) : crearUsuario(d)),
    alGuardar,
  )
  const { datos, errores, set } = f
  const conArea = ROLES_CON_AREA.includes(datos.rol)
  const propio = editar && usuario.id === adminId
  const valido = datos.nombre.trim() && datos.correo.trim() && datos.rol && (!conArea || datos.area)
  // Un área desactivada sigue visible si es la que ya tiene la cuenta.
  const opcionesArea = areas.filter((a) => a.activo || a.prefijo === usuario?.area)
    .map((a) => ({ valor: a.prefijo, texto: `${a.prefijo} · ${a.nombre}${a.activo ? '' : ' (desactivada)'}` }))

  return (
    <Modal titulo={editar ? 'Editar usuario' : 'Nuevo usuario'}
      subtitulo={editar ? `${usuario.nombre} · ${usuario.correo}` : 'La cuenta queda activa y recibe una contraseña temporal.'}
      alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton disabled={!valido} cargando={f.guardando} textoCargando="Guardando…" onClick={f.guardar}>{editar ? 'Guardar cambios' : 'Crear usuario'}</Boton>
      </>}>
      <AlertaError texto={f.error} />
      <div className="form-rejilla">
        <CampoTexto etiqueta="Nombre completo *" className="form-rejilla__ancho" value={datos.nombre} onChange={set('nombre')} error={errores.nombre} placeholder="Ej.: Laura Gómez" data-autofocus />
        <CampoTexto etiqueta="Correo corporativo *" tipo="email" className="form-rejilla__ancho" value={datos.correo} onChange={set('correo')} error={errores.correo}
          placeholder="nombre.apellido@allianz.co" autoComplete="off" ayuda="Es el usuario para iniciar sesión; no se puede repetir." />
        <Selector etiqueta="Rol *" placeholder="Selecciona el rol" value={datos.rol} onChange={set('rol')} error={errores.rol} disabled={propio}
          ayuda={propio ? 'No puedes cambiar tu propio rol.' : undefined}
          opciones={Object.entries(ROLES).map(([valor, r]) => ({ valor, texto: r.nombre }))} />
        <Selector etiqueta={conArea ? 'Área *' : 'Área'} placeholder={conArea ? (opcionesArea.length ? 'Selecciona el área' : 'No hay áreas activas') : 'No aplica para este rol'}
          value={conArea ? datos.area : ''} onChange={set('area')} error={errores.area} disabled={!conArea || !opcionesArea.length}
          ayuda={conArea ? 'Solo verá las tareas de esta área.' : 'Solo el Jefe de área y el Solicitante tienen área.'}
          opciones={conArea ? opcionesArea : []} />
        <CampoTexto etiqueta="Cargo" className="form-rejilla__ancho" value={datos.cargo} onChange={set('cargo')}
          placeholder={datos.rol === 'agencia' ? 'Ej.: Edición de video' : 'Opcional · se usa el nombre del rol'} />
        {datos.rol === 'agencia' && (
          <label className="casilla form-rejilla__ancho">
            <input type="checkbox" checked={datos.coordinacion} onChange={set('coordinacion')} />
            Coordinación de agencia (no aparece como responsable de tareas)
          </label>
        )}
      </div>
      {editar && !propio && <RestablecerClave usuario={usuario} />}
      {!editar && (
        <p className="alerta alerta--info">
          <Icono nombre="alerta" tamano={18} />
          <span>Contraseña temporal: <strong>{CLAVE_DEMO}</strong>. Compártela con la persona por un canal seguro; deberá cambiarla al ingresar.</span>
        </p>
      )}
    </Modal>
  )
}

// M-19 · Nueva área / Editar área
export function ModalArea({ area, alCerrar, alGuardar }) {
  const editar = Boolean(area)
  const conTareas = editar && area.tareas > 0
  const f = useFormulario(
    editar ? { nombre: area.nombre, prefijo: area.prefijo } : { nombre: '', prefijo: '' },
    (d) => (editar ? editarArea(area.id, d) : crearArea(d)),
    alGuardar,
  )
  const { datos, errores, set } = f
  const prefijo = (e) => set('prefijo')({ target: { value: e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) } })
  const valido = datos.nombre.trim() && datos.prefijo.length >= 2

  return (
    <Modal titulo={editar ? 'Editar área' : 'Nueva área'} ancho="sm"
      subtitulo="El prefijo forma el ID de las tareas del área (por ejemplo MK-201)."
      alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton disabled={!valido} cargando={f.guardando} textoCargando="Guardando…" onClick={f.guardar}>{editar ? 'Guardar cambios' : 'Crear área'}</Boton>
      </>}>
      <AlertaError texto={f.error} />
      <CampoTexto etiqueta="Nombre del área *" value={datos.nombre} onChange={set('nombre')} error={errores.nombre} placeholder="Ej.: Marketing" data-autofocus />
      <CampoTexto etiqueta="Prefijo *" value={datos.prefijo} onChange={prefijo} error={errores.prefijo} placeholder="Ej.: MK" disabled={conTareas}
        className="campo--prefijo" maxLength={3} autoComplete="off"
        ayuda={conTareas ? `No se puede cambiar: el área ya tiene ${area.tareas} ${area.tareas === 1 ? 'tarea' : 'tareas'}.` : '2 a 3 letras mayúsculas, único entre todas las áreas.'} />
      {datos.prefijo.length >= 2 && !errores.prefijo && (
        <p className="texto-pequeno">Próxima tarea: <strong>{datos.prefijo}-{editar && conTareas ? '…' : '101'}</strong></p>
      )}
    </Modal>
  )
}

// M-20 · Nuevo tipo de entregable / Editar tipo de entregable
export function ModalTipo({ tipo, alCerrar, alGuardar }) {
  const editar = Boolean(tipo)
  const conTareas = editar && tipo.tareas > 0
  const f = useFormulario(
    editar
      ? { nombre: tipo.nombre, horasEntrega: String(tipo.horasEntrega), horasAjuste: String(tipo.horasAjuste), maxRondas: String(tipo.maxRondas) }
      : { nombre: '', horasEntrega: '', horasAjuste: '', maxRondas: '3' },
    (d) => (editar ? editarTipo(tipo.id, d) : crearTipo(d)),
    alGuardar,
  )
  const { datos, errores, set } = f
  const valido = datos.nombre.trim() && datos.horasEntrega && datos.horasAjuste && datos.maxRondas
  const dias = (h) => (Number(h) > 0 ? ` · ${(Number(h) / 24).toLocaleString('es-CO', { maximumFractionDigits: 1 })} días` : '')

  return (
    <Modal titulo={editar ? 'Editar tipo de entregable' : 'Nuevo tipo de entregable'}
      subtitulo="Los plazos definen el SLA de las tareas de este tipo."
      alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton disabled={!valido} cargando={f.guardando} textoCargando="Guardando…" onClick={f.guardar}>{editar ? 'Guardar cambios' : 'Crear tipo'}</Boton>
      </>}>
      <AlertaError texto={f.error} />
      <div className="form-rejilla">
        <CampoTexto etiqueta="Nombre *" className="form-rejilla__ancho" value={datos.nombre} onChange={set('nombre')} error={errores.nombre}
          placeholder="Ej.: Video corporativo" disabled={conTareas} data-autofocus
          ayuda={conTareas ? 'No se puede cambiar: ya hay tareas de este tipo.' : undefined} />
        <CampoTexto etiqueta="Plazo de entrega (h) *" tipo="number" min="1" step="1" value={datos.horasEntrega} onChange={set('horasEntrega')}
          error={errores.horasEntrega} ayuda={`Desde la aceptación hasta la primera entrega${dias(datos.horasEntrega)}`} />
        <CampoTexto etiqueta="Plazo por ronda (h) *" tipo="number" min="1" step="1" value={datos.horasAjuste} onChange={set('horasAjuste')}
          error={errores.horasAjuste} ayuda={`Para entregar cada corrección${dias(datos.horasAjuste)}`} />
        <CampoTexto etiqueta="Máximo de rondas de ajuste *" tipo="number" min="1" max="10" step="1" value={datos.maxRondas} onChange={set('maxRondas')}
          error={errores.maxRondas} ayuda="Rondas incluidas antes de escalar el caso." />
      </div>
      {editar && (
        <p className="alerta alerta--info">
          <Icono nombre="reloj" tamano={18} />
          <span>Los nuevos plazos aplican al SLA de las tareas de este tipo desde ahora.</span>
        </p>
      )}
    </Modal>
  )
}

// M-18 · Desactivar (usuario, área o tipo de entregable): confirmación genérica, sin borrado.
export function ModalDesactivar({ titulo, nombre, consecuencias, textoBoton, accion, alCerrar, alHecho }) {
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const confirmar = async () => {
    setGuardando(true)
    try {
      alHecho(await accion())
    } catch (e) {
      setError(e.message)
      setGuardando(false)
    }
  }
  return (
    <Modal titulo={titulo} ancho="sm" alCerrar={alCerrar}
      pie={<>
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton variante="peligro-solido" cargando={guardando} textoCargando="Desactivando…" onClick={confirmar}>{textoBoton}</Boton>
      </>}>
      <AlertaError texto={error} />
      <p className="resumen-tarea"><span className="resumen-tarea__etiqueta">Seleccionado</span><strong>{nombre}</strong></p>
      <ul className="lista-avisos">
        {consecuencias.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <p className="texto-pequeno">No se borra ningún dato. Puedes reactivarlo cuando quieras desde esta misma lista.</p>
    </Modal>
  )
}

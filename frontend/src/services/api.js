// Capa de servicios que usan las vistas. Con VITE_DATOS_DEMO=true responde con los datos de prueba
// (apiDemo.js, para demostraciones y capturas); si no, llama a la API REST del backend (apiReal.js).
// Las dos implementaciones exponen las mismas funciones y devuelven los mismos objetos.
import * as demo from './apiDemo'
import * as real from './apiReal'

export {
  ErrorApi, DATOS_DEMO, CLAVE_DEMO, cuentaDemo, horasEnPausa, TRANSICIONES_AGENCIA, RESULTADOS_REVISION,
} from './apiDemo'

const impl = demo.DATOS_DEMO ? demo : real
const usar = (nombre) => (...args) => impl[nombre](...args)

// Sesión
export const iniciarSesion = usar('iniciarSesion')
export const usuarioActual = usar('usuarioActual')
export const cerrarSesion = demo.DATOS_DEMO ? async () => {} : real.cerrarSesion
export const cambiarContrasena = usar('cambiarContrasena')
export const restablecerContrasena = usar('restablecerContrasena')

// Archivos: enlace temporal de descarga (en modo demo no hay archivos reales)
export const urlDescarga = demo.DATOS_DEMO ? async () => null : real.urlDescarga

// Tareas y catálogos
export const listarTareas = usar('listarTareas')
export const listarTiposEntregable = usar('listarTiposEntregable')
export const listarResponsablesAgencia = usar('listarResponsablesAgencia')
export const listarAreas = usar('listarAreas')
export const crearTarea = usar('crearTarea')
export const cancelarTarea = usar('cancelarTarea')
export const cambiarPrioridad = usar('cambiarPrioridad')
export const obtenerTarea = usar('obtenerTarea')
export const listarUsuarios = usar('listarUsuarios')
export const listarJefesArea = usar('listarJefesArea')

// Detalle (Allianz)
export const enviarAJefe = usar('enviarAJefe')
export const aprobarTarea = usar('aprobarTarea')
export const enviarMensaje = usar('enviarMensaje')
export const agregarNotaInterna = usar('agregarNotaInterna')
export const guardarBorradorAjustes = usar('guardarBorradorAjustes')
export const solicitarAjustes = usar('solicitarAjustes')

// Agencia
export const aceptarTarea = usar('aceptarTarea')
export const rechazarTarea = usar('rechazarTarea')
export const cambiarEstado = usar('cambiarEstado')
export const pausarSla = usar('pausarSla')
export const reanudarSla = usar('reanudarSla')
export const subirEntrega = usar('subirEntrega')

// Jefe de área
export const listarRevisiones = usar('listarRevisiones')
export const obtenerRevision = usar('obtenerRevision')
export const responderRevision = usar('responderRevision')

// Solicitante
export const listarSolicitudes = usar('listarSolicitudes')
export const obtenerSolicitud = usar('obtenerSolicitud')

// Métricas y notificaciones
export const listarTareasMetricas = usar('listarTareasMetricas')
export const listarNotificaciones = usar('listarNotificaciones')
export const contarNoLeidas = usar('contarNoLeidas')
export const marcarLeida = usar('marcarLeida')

// Administración
export const listarCuentas = usar('listarCuentas')
export const crearUsuario = usar('crearUsuario')
export const editarUsuario = usar('editarUsuario')
export const cambiarEstadoUsuario = usar('cambiarEstadoUsuario')
export const listarAreasAdmin = usar('listarAreasAdmin')
export const crearArea = usar('crearArea')
export const editarArea = usar('editarArea')
export const cambiarEstadoArea = usar('cambiarEstadoArea')
export const listarTiposAdmin = usar('listarTiposAdmin')
export const crearTipo = usar('crearTipo')
export const editarTipo = usar('editarTipo')
export const cambiarEstadoTipo = usar('cambiarEstadoTipo')

// Capa de servicios. Hoy responde con los datos de prueba de data/mock.js;
// cuando exista el backend, cada función pasa a llamar a la API REST (/api/v1).
import * as datos from '../data/mock'

const espera = (ms = 400) => new Promise((r) => setTimeout(r, ms))

export class ErrorApi extends Error {
  constructor(codigo, mensaje) {
    super(mensaje)
    this.codigo = codigo
  }
}

const sinClave = ({ ...u }) => u

// POST /auth/login
export async function iniciarSesion(correo, clave) {
  await espera(700)
  const usuario = datos.usuarios.find((u) => u.correo.toLowerCase() === correo.trim().toLowerCase())
  if (!usuario || clave !== datos.CLAVE_PRUEBA) {
    throw new ErrorApi('credenciales', 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.')
  }
  if (!usuario.activo) {
    throw new ErrorApi('desactivada', 'Tu cuenta está desactivada. Comunícate con el Administrador de Allianz para recuperar el acceso.')
  }
  return { token: `demo-${usuario.id}`, usuario: sinClave(usuario) }
}

// GET /auth/me
export async function usuarioActual(token) {
  await espera(100)
  const id = Number(String(token).replace('demo-', ''))
  const usuario = datos.usuarios.find((u) => u.id === id && u.activo)
  if (!usuario) throw new ErrorApi('sesion', 'La sesión no es válida.')
  return sinClave(usuario)
}

export function cuentaDemo(clave) {
  return datos.cuentasDemo[clave]
}

export const CLAVE_DEMO = datos.CLAVE_PRUEBA

// ---------------------------------------------------------------------------
// Tareas y catálogos (estado en memoria mientras no exista el backend)

const copia = (x) => structuredClone(x)
// Por defecto el sistema arranca sin tareas. Las tareas de ejemplo del prototipo solo se cargan
// con VITE_DATOS_DEMO=true (demostraciones y capturas del documento).
export const DATOS_DEMO = import.meta.env.VITE_DATOS_DEMO === 'true'
let tareas = DATOS_DEMO ? copia(datos.tareas) : []

// GET /tareas
export async function listarTareas() {
  await espera(250)
  return copia(tareas)
}

// GET /tipos-entregable
export async function listarTiposEntregable() {
  await espera(100)
  return copia(datos.tiposEntregable)
}

// GET /usuarios?rol=agencia (personas que ejecutan tareas)
export async function listarResponsablesAgencia() {
  await espera(100)
  return datos.usuarios.filter((u) => u.rol === 'agencia' && u.activo && !u.coordinacion).map(sinClave)
}

export async function contarNoLeidas(rol) {
  return datos.notificacionesSinLeer[rol] ?? 0
}

// GET /areas · catálogo de áreas con su prefijo
export async function listarAreas() {
  await espera(100)
  return copia(datos.areas.filter((a) => a.activo))
}

// El ID de la tarea se forma con el prefijo del área y un consecutivo propio de esa área.
function siguienteId(prefijo) {
  const numeros = tareas.filter((t) => t.id.startsWith(`${prefijo}-`)).map((t) => Number(t.id.split('-')[1]))
  return `${prefijo}-${Math.max(100, ...numeros) + 1}`
}

// POST /tareas · el servidor asigna el ID y la fecha de ingreso
export async function crearTarea(datosTarea, usuarioId) {
  await espera(600)
  const tarea = {
    ...datosTarea,
    id: siguienteId(datosTarea.area),
    estado: 'por_aceptar',
    sla: 'no_iniciado',
    ronda: 0,
    responsableAllianz: usuarioId,
    fechaCreacion: new Date().toISOString().slice(0, 16),
  }
  tareas = [...tareas, tarea]
  return copia(tarea)
}

// POST /tareas/:id/cancelar · borrado lógico: la tarea no se elimina, queda «cancelada» con autor, fecha y motivo
export async function cancelarTarea(id, motivo, usuarioId) {
  await espera(500)
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo de la cancelación es obligatorio.')
  tareas = tareas.map((t) => (t.id === id
    ? { ...t, estado: 'cancelada', canceladaEn: new Date().toISOString().slice(0, 16), canceladaPor: usuarioId, motivoCancelacion: motivo.trim() }
    : t))
  return copia(tareas.find((t) => t.id === id))
}

// PATCH /tareas/:id/prioridad
export async function cambiarPrioridad(id, prioridad, motivo) {
  await espera(500)
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo del cambio es obligatorio.')
  tareas = tareas.map((t) => (t.id === id ? { ...t, prioridad } : t))
  return copia(tareas.find((t) => t.id === id))
}

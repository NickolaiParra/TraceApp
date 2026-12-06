// Capa de servicios. Hoy responde con los datos de prueba de data/mock.js;
// cuando exista el backend, cada función pasa a llamar a la API REST (/api/v1).
import * as datos from '../data/mock'
import { ahora } from '../utils'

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
const detalles = DATOS_DEMO ? copia(datos.detalles) : {}
// Sin datos de ejemplo no hay áreas: se crean desde Usuarios › Áreas.
let areas = DATOS_DEMO ? copia(datos.areas) : []

const nombreUsuario = (id) => datos.usuarios.find((u) => u.id === id)?.nombre ?? ''

// Detalle de una tarea; si no tiene historial registrado se arma con su evento de creación.
function detalleDe(tarea) {
  if (!detalles[tarea.id]) {
    detalles[tarea.id] = {
      aceptadaEn: null, corteSla: null, audiencia: '', instruccionesExtra: '',
      entregas: [], rondas: [], mensajes: [], notas: [], notasInternas: [], revision: null,
      eventos: [{ fecha: tarea.fechaCreacion, titulo: 'Tarea creada · Por aceptar', detalle: `${nombreUsuario(tarea.responsableAllianz)} registra el brief original.`, tipo: 'principal' }],
    }
  }
  return detalles[tarea.id]
}
const registrar = (tarea, evento) => detalleDe(tarea).eventos.push({ fecha: ahora(), tipo: 'principal', ...evento })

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
  return copia(areas.filter((a) => a.activo))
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
    fechaCreacion: ahora(),
  }
  tareas = [...tareas, tarea]
  detalleDe(tarea)
  return copia(tarea)
}

// POST /tareas/:id/cancelar · borrado lógico: la tarea no se elimina, queda «cancelada» con autor, fecha y motivo
export async function cancelarTarea(id, motivo, usuarioId) {
  await espera(500)
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo de la cancelación es obligatorio.')
  tareas = tareas.map((t) => (t.id === id
    ? { ...t, estado: 'cancelada', canceladaEn: new Date().toISOString().slice(0, 16), canceladaPor: usuarioId, motivoCancelacion: motivo.trim() }
    : t))
  const tarea = tareas.find((t) => t.id === id)
  registrar(tarea, { titulo: 'Tarea cancelada', detalle: `${nombreUsuario(usuarioId)} · ${motivo.trim()}`, tipo: 'ajuste' })
  return copia(tarea)
}

// PATCH /tareas/:id/prioridad
export async function cambiarPrioridad(id, prioridad, motivo) {
  await espera(500)
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo del cambio es obligatorio.')
  const anterior = tareas.find((t) => t.id === id)
  tareas = tareas.map((t) => (t.id === id ? { ...t, prioridad } : t))
  registrar(anterior, { titulo: `Prioridad: ${anterior.prioridad} → ${prioridad}`, detalle: motivo.trim() })
  return copia(tareas.find((t) => t.id === id))
}

// ---------------------------------------------------------------------------
// Detalle de tarea (Allianz)

// GET /tareas/:id
export async function obtenerTarea(id) {
  await espera(250)
  const tarea = tareas.find((t) => t.id === id)
  if (!tarea) throw new ErrorApi('no_encontrada', 'La tarea no existe o fue eliminada.')
  return copia({ ...tarea, ...detalleDe(tarea) })
}

export async function listarUsuarios() {
  await espera(80)
  return datos.usuarios.map(sinClave)
}

// GET /usuarios?rol=revisor
export async function listarJefesArea() {
  await espera(80)
  return datos.usuarios.filter((u) => u.rol === 'revisor' && u.activo).map(sinClave)
}

// POST /tareas/:id/revision-jefe
export async function enviarAJefe(id, jefeId, indicaciones, usuarioId) {
  await espera(600)
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  const version = d.entregas.at(-1)?.version
  d.revision = { jefe: jefeId, version, indicaciones: indicaciones.trim(), enviadaEn: ahora(), enviadaPor: usuarioId, estado: 'pendiente' }
  registrar(tarea, { titulo: `Enviada al Jefe de área · v${version}`, detalle: `${nombreUsuario(usuarioId)} envía la entrega a ${nombreUsuario(jefeId)}.` })
  return copia(d.revision)
}

// POST /tareas/:id/aprobar
export async function aprobarTarea(id, comentario, usuarioId) {
  await espera(700)
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  // El SLA se mide con la fecha de la última entrega frente a la fecha límite.
  const limite = tarea.fechaLimite.length > 10 ? tarea.fechaLimite : `${tarea.fechaLimite}T23:59`
  const sla = (d.entregas.at(-1)?.fecha ?? ahora()) <= limite ? 'entregada' : 'vencida'
  tareas = tareas.map((t) => (t.id === id ? { ...t, estado: 'finalizado', sla } : t))
  d.cierre = { comentario: comentario.trim(), fecha: ahora(), por: usuarioId }
  d.corteSla = d.cierre.fecha
  registrar(tarea, { titulo: `Entrega v${d.entregas.at(-1)?.version} aprobada → Finalizado`, detalle: `${nombreUsuario(usuarioId)} cierra la tarea.`, tipo: 'aprobacion' })
  return obtenerTarea(id)
}

// POST /tareas/:id/mensajes
export async function enviarMensaje(id, texto, adjuntos, usuarioId) {
  await espera(400)
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  const mensaje = { autor: usuarioId, fecha: ahora(), ronda: tarea.ronda, version: d.entregas.at(-1)?.version ?? null, texto: texto.trim(), adjuntos }
  d.mensajes.push(mensaje)
  return copia(mensaje)
}

// POST /tareas/:id/notas-internas · notas entre administradores de Allianz (no las ven la agencia ni el Jefe de área)
export async function agregarNotaInterna(id, texto, usuarioId) {
  await espera(300)
  const tarea = tareas.find((t) => t.id === id)
  const nota = { autor: usuarioId, fecha: ahora(), ronda: tarea.ronda, texto: texto.trim() }
  const d = detalleDe(tarea)
  d.notasInternas = [...(d.notasInternas ?? []), nota]
  return copia(nota)
}

// ---------------------------------------------------------------------------
// Consolidar observaciones (paquete único de ajustes por ronda)

// PUT /tareas/:id/ajustes/borrador · guarda el paquete sin enviarlo ni cambiar el estado
export async function guardarBorradorAjustes(id, borrador) {
  await espera(400)
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  d.borrador = { ...copia(borrador), guardadoEn: ahora() }
  return copia(d.borrador)
}

// POST /tareas/:id/ajustes · envía el paquete: abre la siguiente ronda y la tarea pasa a Corrección
export async function solicitarAjustes(id, { causa, mensaje, adjuntos }, usuarioId) {
  await espera(700)
  if (!causa || !mensaje?.trim()) throw new ErrorApi('validacion', 'La causa y el mensaje son obligatorios.')
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  const version = d.entregas.at(-1)?.version
  const rondaActual = tarea.ronda
  const nueva = rondaActual + 1
  const fecha = ahora()
  d.mensajes.push({ autor: usuarioId, fecha, ronda: rondaActual, version, texto: mensaje.trim(), adjuntos: copia(adjuntos), paquete: true })
  d.rondas.push({ numero: nueva, version, fecha, causa, descripcion: mensaje.trim(), resultado: `Pendiente de nueva entrega · Ronda de ajuste ${nueva}` })
  d.eventos.push({ fecha, titulo: 'Ajustes solicitados → Corrección', detalle: `Ronda de ajuste ${nueva} · Paquete sobre v${version} enviado por ${nombreUsuario(usuarioId)}.`, tipo: 'ajuste' })
  d.borrador = null
  d.revision = null
  tareas = tareas.map((t) => (t.id === id ? { ...t, estado: 'correccion', ronda: nueva } : t))
  return obtenerTarea(id)
}

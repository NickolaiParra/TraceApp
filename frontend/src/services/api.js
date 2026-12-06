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
Object.values(detalles).forEach((d) => { if (!d.revision && d.revisiones?.length) d.revision = d.revisiones.at(-1) })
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
    if (DATOS_DEMO && !['por_aceptar', 'rechazada'].includes(tarea.estado)) completarEjemplo(tarea, detalles[tarea.id])
  }
  const d = detalles[tarea.id]
  if (!d.revisiones) {
    d.revisiones = DATOS_DEMO ? copia(datos.revisionesDemo[tarea.id] ?? []) : []
    if (!d.revision) d.revision = d.revisiones.at(-1) ?? null
  }
  return d
}

// Tareas de ejemplo sin historial propio: se completan con una aceptación y sus entregas
// para que su detalle sea coherente con el estado que muestran en el tablero.
function completarEjemplo(tarea, d) {
  const mas = (iso, horas) => new Date(new Date(`${iso}Z`).getTime() + horas * 3600000).toISOString().slice(0, 16)
  // La aceptación se ubica para que el SLA consumido coincida con la etiqueta de SLA del tablero.
  const horas = datos.tiposEntregable.find((t) => t.nombre === tarea.tipo)?.horasEntrega ?? 120
  const consumido = { en_tiempo: 0.5, por_vencer: 0.8, vence_manana: 0.85, vencida: 1.1, entregada: 0.7 }[tarea.sla] ?? 0.5
  const desdeAhora = mas(ahora(), -Math.round(horas * consumido))
  const finalizada = tarea.estado === 'finalizado'
  d.aceptadaEn = !finalizada && desdeAhora > tarea.fechaCreacion ? desdeAhora : mas(tarea.fechaCreacion, 1)
  // Una tarea finalizada entregó dentro del plazo: sus versiones se reparten antes de la fecha límite.
  const limite = tarea.fechaLimite.length > 10 ? tarea.fechaLimite : `${tarea.fechaLimite}T18:00`
  const plazo = finalizada ? Math.max(4, (new Date(`${limite}Z`) - new Date(`${d.aceptadaEn}Z`)) / 3600000 * 0.8) : horas * Math.min(consumido, 1)
  d.eventos.push({ fecha: d.aceptadaEn, titulo: 'Aceptación de la agencia → Inicio', detalle: `${nombreUsuario(tarea.responsable)} acepta. Comienza el SLA.`, tipo: 'principal' })
  const versiones = ['en_revision', 'finalizado'].includes(tarea.estado) ? Math.max(tarea.ronda, 1) : tarea.estado === 'correccion' ? Math.max(tarea.ronda - 1, 1) : 0
  for (let v = 1; v <= versiones; v += 1) {
    const fecha = mas(d.aceptadaEn, Math.round((plazo * v) / (versiones + 0.5)))
    d.entregas.push({ version: v, ronda: v, archivo: `${tarea.id}_v${v}.mp4`, tipo: 'MP4', tamano: `${40 + v * 6} MB`, fecha, descripcion: v === 1 ? 'Primera propuesta' : `Ajustes de la ronda ${v - 1}`, autor: tarea.responsable })
    d.eventos.push({ fecha, titulo: `Entrega v${v} → En revisión`, detalle: `Ronda de ajuste ${v} · ${tarea.id}_v${v}.mp4`, tipo: 'principal' })
  }
  if (finalizada && d.entregas.length) {
    const ultima = d.entregas.at(-1)
    d.corteSla = ultima.fecha
    d.cierre = { comentario: '', fecha: mas(ultima.fecha, 2), por: tarea.responsableAllianz }
    d.eventos.push({ fecha: d.cierre.fecha, titulo: `Entrega v${ultima.version} aprobada → Finalizado`, detalle: `${nombreUsuario(tarea.responsableAllianz)} cierra la tarea.`, tipo: 'aprobacion' })
  }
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
  d.revision = { jefe: jefeId, version, ronda: tarea.ronda, indicaciones: indicaciones.trim(), enviadaEn: ahora(), enviadaPor: usuarioId, estado: 'pendiente' }
  d.revisiones.push(d.revision)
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

// ---------------------------------------------------------------------------
// Agencia: aceptación, estados de producción, pausas del SLA y nuevas versiones

// Transiciones que la agencia puede hacer directamente. Pasar a «En revisión» ocurre al enviar una versión.
export const TRANSICIONES_AGENCIA = { inicio: ['en_proceso'] }
const actualizar = (id, cambios) => { tareas = tareas.map((t) => (t.id === id ? { ...t, ...cambios } : t)) }

// POST /tareas/:id/aceptar · la tarea pasa a Inicio y comienza el SLA
export async function aceptarTarea(id, usuarioId) {
  await espera(500)
  const tarea = tareas.find((t) => t.id === id)
  if (tarea.estado !== 'por_aceptar') throw new ErrorApi('estado', 'La tarea ya no está por aceptar.')
  const d = detalleDe(tarea)
  d.aceptadaEn = ahora()
  actualizar(id, { estado: 'inicio', sla: 'en_tiempo' })
  registrar(tarea, { titulo: 'Aceptación de la agencia → Inicio', detalle: `${nombreUsuario(usuarioId)} acepta. Comienza el SLA.` })
  return obtenerTarea(id)
}

// POST /tareas/:id/rechazar · causa obligatoria; el SLA no se inicia
export async function rechazarTarea(id, causa, usuarioId) {
  await espera(500)
  if (!causa?.trim()) throw new ErrorApi('validacion', 'La causa es obligatoria para rechazar la tarea.')
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  d.rechazo = { causa: causa.trim(), fecha: ahora(), por: usuarioId }
  actualizar(id, { estado: 'rechazada', sla: 'no_iniciado' })
  registrar(tarea, { titulo: 'Tarea rechazada por la agencia', detalle: `${nombreUsuario(usuarioId)} · ${causa.trim()}`, tipo: 'ajuste' })
  return obtenerTarea(id)
}

// PATCH /tareas/:id/estado
export async function cambiarEstado(id, estado, usuarioId) {
  await espera(400)
  const tarea = tareas.find((t) => t.id === id)
  if (!TRANSICIONES_AGENCIA[tarea.estado]?.includes(estado)) throw new ErrorApi('estado', 'Ese cambio de estado no está permitido.')
  actualizar(id, { estado })
  registrar(tarea, { titulo: 'Producción iniciada → En proceso', detalle: `${nombreUsuario(usuarioId)} inicia la producción.` })
  return obtenerTarea(id)
}

// Horas en pausa (pausas cerradas y la pausa en curso hasta «hasta»).
export function horasEnPausa(detalle, hasta) {
  const cerradas = (detalle.pausas ?? []).reduce((s, p) => s + (new Date(p.hasta) - new Date(p.desde)), 0)
  const abierta = detalle.pausa ? Math.max(0, new Date(hasta) - new Date(detalle.pausa.desde)) : 0
  return Math.floor((cerradas + abierta) / 3600000)
}

// POST /tareas/:id/pausas · el tiempo consumido se conserva; no se reinicia el SLA
export async function pausarSla(id, motivo, usuarioId) {
  await espera(500)
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo es obligatorio para pausar el SLA.')
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  d.pausa = { desde: ahora(), motivo: motivo.trim(), por: usuarioId }
  registrar(tarea, { titulo: 'SLA en pausa', detalle: `${nombreUsuario(usuarioId)} · ${motivo.trim()}`, tipo: 'ajuste' })
  return obtenerTarea(id)
}

// POST /tareas/:id/pausas/reanudar
export async function reanudarSla(id, usuarioId) {
  await espera(400)
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  if (!d.pausa) return obtenerTarea(id)
  d.pausas = [...(d.pausas ?? []), { ...d.pausa, hasta: ahora() }]
  d.pausa = null
  registrar(tarea, { titulo: 'SLA reanudado', detalle: `${nombreUsuario(usuarioId)} reanuda el tiempo de producción.` })
  return obtenerTarea(id)
}

// POST /tareas/:id/entregas · crea la siguiente versión (vN) y la tarea pasa a En revisión
export async function subirEntrega(id, { archivo, tipo, tamano, descripcion }, usuarioId) {
  await espera(800)
  const tarea = tareas.find((t) => t.id === id)
  if (!['en_proceso', 'correccion'].includes(tarea.estado)) throw new ErrorApi('estado', 'La tarea no admite una nueva versión en su estado actual.')
  const d = detalleDe(tarea)
  const version = (d.entregas.at(-1)?.version ?? 0) + 1
  const ronda = Math.max(tarea.ronda, 1)
  const fecha = ahora()
  d.entregas.push({ version, ronda, archivo, tipo, tamano, fecha, descripcion: descripcion?.trim() || `Versión ${version}`, autor: usuarioId,
    resumen: `${descripcion?.trim() || `Versión ${version}`}. Enviada el ${fecha.slice(8, 10)}/${fecha.slice(5, 7)} a las ${fecha.slice(11, 16)}. Pendiente de revisión de Allianz.` })
  const rondaAbierta = d.rondas.find((r) => r.numero === tarea.ronda)
  if (rondaAbierta && rondaAbierta.version < version) rondaAbierta.resultado = `Entregado en v${version} · Pendiente de revisión`
  d.revision = null
  actualizar(id, { estado: 'en_revision' })
  registrar(tarea, { titulo: `Entrega v${version} → En revisión`, detalle: `Ronda de ajuste ${ronda} · ${archivo} · ${tamano}` })
  return obtenerTarea(id)
}

// ---------------------------------------------------------------------------
// Jefe de área: bandeja y respuesta privada a Allianz

export const RESULTADOS_REVISION = { pendiente: 'Pendiente de tu revisión', visto_bueno: 'Visto bueno', ajustes: 'Ajustes sugeridos' }

// GET /revisiones?jefe=:id · solo las tareas que Allianz le envió (la última revisión de cada tarea)
export async function listarRevisiones(jefeId) {
  await espera(250)
  return tareas.flatMap((t) => {
    const r = detalleDe(t).revisiones.filter((x) => x.jefe === jefeId).at(-1)
    return r ? [{ tarea: copia(t), revision: copia(r) }] : []
  }).sort((a, b) => b.revision.enviadaEn.localeCompare(a.revision.enviadaEn))
}

// GET /revisiones/:tareaId · detalle visible para el Jefe de área (sin chat, notas internas ni rondas)
export async function obtenerRevision(id, jefeId) {
  await espera(250)
  const tarea = tareas.find((t) => t.id === id)
  const r = tarea && detalleDe(tarea).revisiones.filter((x) => x.jefe === jefeId).at(-1)
  if (!r) throw new ErrorApi('no_encontrada', 'Esta tarea no te fue enviada para revisión.')
  const d = detalleDe(tarea)
  return copia({
    tarea, revision: r,
    entrega: d.entregas.find((e) => e.version === r.version) ?? null,
    nota: d.notas.find((n) => n.autor === jefeId && n.version === r.version && n.ronda === r.ronda) ?? null,
  })
}

// POST /revisiones/:tareaId/respuesta · visto bueno o ajustes; la nota llega solo al Administrador de Allianz
export async function responderRevision(id, jefeId, resultado, nota) {
  await espera(600)
  if (resultado === 'ajustes' && !nota?.trim()) throw new ErrorApi('validacion', 'La nota es obligatoria para sugerir ajustes.')
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  const r = d.revisiones.filter((x) => x.jefe === jefeId).at(-1)
  if (!r || r.estado !== 'pendiente') throw new ErrorApi('estado', 'Esta revisión ya fue enviada.')
  r.estado = resultado
  r.respondidaEn = ahora()
  if (d.revision && d.revision !== r && d.revision.jefe === jefeId && d.revision.version === r.version) Object.assign(d.revision, r)
  const texto = nota?.trim() || 'Visto bueno sin observaciones.'
  d.notas.push({ autor: jefeId, fecha: r.respondidaEn, ronda: r.ronda, version: r.version, resultado, texto })
  registrar(tarea, { titulo: `Revisión del Jefe de área · ${RESULTADOS_REVISION[resultado]}`, detalle: `${nombreUsuario(jefeId)} responde sobre v${r.version}.` })
  return obtenerRevision(id, jefeId)
}

// ---------------------------------------------------------------------------
// Solicitante: consulta en solo lectura de las tareas de su área

const EVENTOS_INTERNOS = [/^Enviada al Jefe de área/, /^Revisión del Jefe de área/]

// GET /solicitudes?area=:prefijo
export async function listarSolicitudes(area) {
  await espera(250)
  return copia(tareas.filter((t) => t.area === area))
}

// GET /solicitudes/:id · sin chat, notas ni revisiones internas; archivos solo tras la aprobación
export async function obtenerSolicitud(id, area) {
  await espera(250)
  const tarea = tareas.find((t) => t.id === id && t.area === area)
  if (!tarea) throw new ErrorApi('no_encontrada', 'La solicitud no existe o no pertenece a tu área.')
  const d = detalleDe(tarea)
  return copia({
    ...tarea,
    aceptadaEn: d.aceptadaEn,
    cierre: d.cierre ?? null,
    entregas: d.entregas,
    rondas: d.rondas.map(({ causa, ...r }) => r),
    eventos: d.eventos.filter((e) => !EVENTOS_INTERNOS.some((r) => r.test(e.titulo))),
  })
}

// ---------------------------------------------------------------------------
// Métricas: tareas con su historial (entregas, rondas, revisiones, pausas) para calcular indicadores

// GET /metricas/tareas · el alcance por rol lo aplica la vista (en el backend, el servidor)
export async function listarTareasMetricas() {
  await espera(300)
  return copia(tareas.map((t) => {
    const d = detalleDe(t)
    return {
      ...t, aceptadaEn: d.aceptadaEn, corteSla: d.corteSla, entregas: d.entregas, rondas: d.rondas,
      revisiones: d.revisiones, pausa: d.pausa ?? null, pausas: d.pausas ?? [], cierre: d.cierre ?? null,
    }
  }))
}

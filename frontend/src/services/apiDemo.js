// Capa de servicios. Hoy responde con los datos de prueba de data/mock.js;
// cuando exista el backend, cada función pasa a llamar a la API REST (/api/v1).
import * as datos from '../data/mock'
import { ahora } from '../utils'
import { PRIORIDADES } from '../data/catalogos'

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
  usuario.ultimoAcceso = ahora()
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
// Por defecto se usa la API del backend (apiReal.js). Las tareas de ejemplo del prototipo solo se cargan
// con VITE_DATOS_DEMO=true (demostraciones y capturas del documento).
export const DATOS_DEMO = import.meta.env.VITE_DATOS_DEMO === 'true'
let tareas = DATOS_DEMO ? copia(datos.tareas) : []
const detalles = DATOS_DEMO ? copia(datos.detalles) : {}
Object.values(detalles).forEach((d) => { if (!d.revision && d.revisiones?.length) d.revision = d.revisiones.at(-1) })
// Sin datos de ejemplo no hay áreas: se crean desde Usuarios › Áreas.
let areas = DATOS_DEMO ? copia(datos.areas) : []
let tipos = copia(datos.tiposEntregable)
const usuarios = datos.usuarios
usuarios.forEach((u) => { u.ultimoAcceso ??= DATOS_DEMO ? datos.ultimosAccesos[u.id] ?? null : null })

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

// GET /tipos-entregable · incluye los desactivados (las tareas antiguas conservan su plazo);
// los selectores de tarea nueva muestran solo los activos.
export async function listarTiposEntregable() {
  await espera(100)
  return copia(tipos)
}

// GET /usuarios?rol=agencia (personas que ejecutan tareas)
export async function listarResponsablesAgencia() {
  await espera(100)
  return datos.usuarios.filter((u) => u.rol === 'agencia' && u.activo && !u.coordinacion).map(sinClave)
}

// GET /areas · catálogo de áreas con su prefijo (por defecto solo las activas)
export async function listarAreas(todas = false) {
  await espera(100)
  return copia(todas ? areas : areas.filter((a) => a.activo))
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
  notificar({ rol: 'agencia' }, { tipo: 'tarea', tarea, titulo: 'Nueva tarea por aceptar', descripcion: `Allianz creó «${tarea.nombre}» (${tarea.tipo}). Acéptala o recházala para iniciar el SLA.` }, usuarioId)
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
  const aviso = { tipo: 'cancelada', tarea, titulo: 'Tarea cancelada', descripcion: `«${tarea.nombre}» fue cancelada: ${motivo.trim()}` }
  notificar({ rol: 'agencia' }, aviso, usuarioId)
  notificar({ rol: 'solicitante', area: tarea.area }, aviso, usuarioId)
  return copia(tarea)
}

// PATCH /tareas/:id/prioridad
export async function cambiarPrioridad(id, prioridad, motivo, usuarioId) {
  await espera(500)
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo del cambio es obligatorio.')
  const anterior = tareas.find((t) => t.id === id)
  tareas = tareas.map((t) => (t.id === id ? { ...t, prioridad } : t))
  registrar(anterior, { titulo: `Prioridad: ${anterior.prioridad} → ${prioridad}`, detalle: motivo.trim() })
  notificar({ rol: 'agencia' }, { tipo: 'prioridad', tarea: anterior, titulo: 'Prioridad actualizada', descripcion: `«${anterior.nombre}» pasó de ${PRIORIDADES[anterior.prioridad]} a ${PRIORIDADES[prioridad]}.` }, usuarioId)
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
  notificar({ rol: 'revisor', usuario: jefeId }, { tipo: 'revision', tarea, titulo: 'Entrega para revisar', descripcion: `Allianz te envió la v${version} de «${tarea.nombre}».` }, usuarioId)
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
  notificar({ rol: 'agencia' }, { tipo: 'finalizada', tarea, titulo: 'Entrega aprobada', descripcion: `Allianz aprobó la v${d.entregas.at(-1)?.version} de «${tarea.nombre}». La tarea queda Finalizada.` }, usuarioId)
  notificar({ rol: 'solicitante', area: tarea.area }, { tipo: 'finalizada', tarea, titulo: 'Solicitud finalizada', descripcion: `«${tarea.nombre}» fue aprobada. El material ya está disponible.` }, usuarioId)
  return obtenerTarea(id)
}

// POST /tareas/:id/mensajes
export async function enviarMensaje(id, texto, adjuntos, usuarioId) {
  await espera(400)
  const tarea = tareas.find((t) => t.id === id)
  const d = detalleDe(tarea)
  const mensaje = { autor: usuarioId, fecha: ahora(), ronda: tarea.ronda, version: d.entregas.at(-1)?.version ?? null, texto: texto.trim(), adjuntos }
  d.mensajes.push(mensaje)
  const deAgencia = datos.usuarios.find((u) => u.id === usuarioId)?.rol === 'agencia'
  const extracto = texto.trim().length > 90 ? `${texto.trim().slice(0, 90)}…` : texto.trim()
  notificar({ rol: deAgencia ? 'administrador_allianz' : 'agencia' }, { tipo: 'comentario', tarea, titulo: 'Comentario nuevo', descripcion: `${deAgencia ? nombreUsuario(usuarioId) : 'Allianz'}: «${extracto || 'Adjuntó archivos'}»` }, usuarioId)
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
  notificar({ rol: 'agencia' }, { tipo: 'ajuste', tarea, titulo: 'Nueva ronda de ajuste', descripcion: `Allianz envió el paquete de ajustes sobre la v${version}. Se abre la ronda de ajuste ${nueva}.` }, usuarioId)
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
  notificar({ rol: 'administrador_allianz' }, { tipo: 'tarea', tarea, titulo: 'Tarea aceptada', descripcion: `${nombreUsuario(usuarioId)} aceptó «${tarea.nombre}». Comienza el SLA.` }, usuarioId)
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
  notificar({ rol: 'administrador_allianz' }, { tipo: 'cancelada', tarea, titulo: 'Tarea rechazada', descripcion: `La agencia rechazó «${tarea.nombre}»: ${causa.trim()}` }, usuarioId)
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
  notificar({ rol: 'administrador_allianz' }, { tipo: 'sla', tarea, titulo: 'SLA en pausa', descripcion: `${nombreUsuario(usuarioId)} pausó el SLA: ${motivo.trim()}` }, usuarioId)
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
  notificar({ rol: 'administrador_allianz' }, { tipo: 'entrega', tarea, titulo: 'Entrega por aprobar', descripcion: `${nombreUsuario(usuarioId)} cargó la v${version} de «${tarea.nombre}».` }, usuarioId)
  notificar({ rol: 'solicitante', area: tarea.area }, { tipo: 'entrega', tarea, titulo: 'Nueva entrega en revisión', descripcion: `La agencia entregó la v${version} de «${tarea.nombre}».` }, usuarioId)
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
  notificar({ rol: 'administrador_allianz' }, { tipo: 'revision', tarea, titulo: 'Revisión del Jefe de área', descripcion: `${nombreUsuario(jefeId)} ${resultado === 'ajustes' ? 'sugiere ajustes' : 'da el visto bueno'} sobre la v${r.version}. Su nota está en Comunicación.` }, jefeId)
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

// ---------------------------------------------------------------------------
// Notificaciones (V-02): cada aviso indica a quién llega (rol y, si aplica, usuario o área)
// y quiénes ya lo leyeron. Los avisos de ejemplo solo existen con VITE_DATOS_DEMO=true.

let notificaciones = DATOS_DEMO
  ? datos.notificaciones.map(({ leida, ...n }) => ({ ...n, leidaPor: [], leidaTodos: leida }))
  : []

const esPara = (n, u) => n.para.rol === u.rol
  && (n.para.usuario == null || n.para.usuario === u.id)
  && (n.para.area == null || n.para.area === u.area)
  && n.autor !== u.id
const leidaPor = (n, u) => n.leidaTodos || n.leidaPor.includes(u.id)

function notificar(para, { tipo, tarea, titulo, descripcion }, autor) {
  const id = Math.max(0, ...notificaciones.map((n) => n.id)) + 1
  notificaciones = [...notificaciones, { id, para, tipo, tarea: tarea.id, titulo: `${titulo} · ${tarea.id}`, descripcion, fecha: ahora(), autor, leidaPor: [], leidaTodos: false }]
}

// GET /notificaciones · avisos del usuario, del más reciente al más antiguo
export async function listarNotificaciones(usuario) {
  await espera(150)
  return notificaciones.filter((n) => esPara(n, usuario))
    .map((n) => ({ id: n.id, tipo: n.tipo, tarea: n.tarea, titulo: n.titulo, descripcion: n.descripcion, fecha: n.fecha, leida: leidaPor(n, usuario) }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
}

export async function contarNoLeidas(usuario) {
  return notificaciones.filter((n) => esPara(n, usuario) && !leidaPor(n, usuario)).length
}

// POST /notificaciones/:id/leida · sin id marca todas como leídas
export async function marcarLeida(usuario, id = null) {
  await espera(120)
  notificaciones.forEach((n) => {
    if ((id == null || n.id === id) && esPara(n, usuario) && !leidaPor(n, usuario)) n.leidaPor.push(usuario.id)
  })
}

// ---------------------------------------------------------------------------
// Administración (V-10): usuarios, áreas y tipos de entregable. Nada se borra: se desactiva.

const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)
const ROLES_CON_AREA = ['revisor', 'solicitante']

function validarUsuario(d, id = null) {
  const errores = {}
  const correo = d.correo?.trim().toLowerCase() ?? ''
  if (!d.nombre?.trim()) errores.nombre = 'Escribe el nombre completo.'
  if (!correo) errores.correo = 'Escribe el correo corporativo.'
  else if (!correoValido(correo)) errores.correo = 'El correo no es válido.'
  else if (usuarios.some((u) => u.correo.toLowerCase() === correo && u.id !== id)) errores.correo = 'Ya existe una cuenta con este correo.'
  if (!d.rol) errores.rol = 'Selecciona el rol.'
  if (ROLES_CON_AREA.includes(d.rol) && !d.area) errores.area = 'El área es obligatoria para este rol.'
  if (Object.keys(errores).length) throw Object.assign(new ErrorApi('validacion', 'Revisa los campos marcados.'), { errores })
  const cargo = d.cargo?.trim() || { administrador_allianz: 'Administrador Allianz', revisor: 'Jefe de área', solicitante: 'Solicitante', agencia: 'Agencia' }[d.rol]
  return {
    nombre: d.nombre.trim(), correo, rol: d.rol, cargo,
    area: ROLES_CON_AREA.includes(d.rol) ? d.area : null,
    coordinacion: d.rol === 'agencia' && Boolean(d.coordinacion),
  }
}

// GET /usuarios (todas las cuentas, activas y desactivadas)
export async function listarCuentas() {
  await espera(200)
  return usuarios.map(sinClave).map(copia)
}

// POST /usuarios · la cuenta nace activa con la contraseña temporal
export async function crearUsuario(d) {
  await espera(500)
  const nuevo = { id: Math.max(...usuarios.map((u) => u.id)) + 1, ...validarUsuario(d), activo: true, ultimoAcceso: null }
  usuarios.push(nuevo)
  return copia(nuevo)
}

// PUT /usuarios/:id
export async function editarUsuario(id, d, adminId) {
  await espera(500)
  const u = usuarios.find((x) => x.id === id)
  const cambios = validarUsuario(d, id)
  if (id === adminId && cambios.rol !== u.rol) throw new ErrorApi('validacion', 'No puedes cambiar tu propio rol.')
  Object.assign(u, cambios)
  return copia(u)
}

// PATCH /usuarios/:id/estado · al desactivar, la cuenta pierde el acceso de inmediato
export async function cambiarEstadoUsuario(id, activo, adminId) {
  await espera(400)
  if (id === adminId && !activo) throw new ErrorApi('validacion', 'No puedes desactivar tu propia cuenta.')
  const u = usuarios.find((x) => x.id === id)
  u.activo = activo
  return copia(u)
}

// Contraseñas en modo demostración: todas las cuentas usan la clave de prueba.
export async function cambiarContrasena(actual, nueva) {
  await espera(400)
  const errores = {}
  if (actual !== datos.CLAVE_PRUEBA) errores.actual = 'La contraseña actual no es correcta.'
  if (!nueva || nueva.length < 8) errores.nueva = 'La nueva contraseña debe tener al menos 8 caracteres.'
  if (Object.keys(errores).length) throw Object.assign(new ErrorApi('validacion', 'Revisa los campos marcados'), { errores })
  return null
}

export async function restablecerContrasena() {
  await espera(400)
  return datos.CLAVE_PRUEBA
}

// Áreas con el número de usuarios y de tareas (el prefijo no se cambia si el área ya tiene tareas).
export async function listarAreasAdmin() {
  await espera(200)
  return areas.map((a) => ({
    ...copia(a),
    tareas: tareas.filter((t) => t.area === a.prefijo).length,
    usuarios: usuarios.filter((u) => u.area === a.prefijo && u.activo).length,
  }))
}

function validarArea(d, id = null) {
  const errores = {}
  const prefijo = d.prefijo?.trim().toUpperCase() ?? ''
  const nombre = d.nombre?.trim() ?? ''
  if (!nombre) errores.nombre = 'Escribe el nombre del área.'
  else if (areas.some((a) => a.nombre.toLowerCase() === nombre.toLowerCase() && a.id !== id)) errores.nombre = 'Ya existe un área con este nombre.'
  if (!/^[A-Z]{2,3}$/.test(prefijo)) errores.prefijo = 'Usa de 2 a 3 letras mayúsculas, sin tildes ni números.'
  else if (areas.some((a) => a.prefijo === prefijo && a.id !== id)) errores.prefijo = 'Ese prefijo ya lo usa otra área.'
  if (Object.keys(errores).length) throw Object.assign(new ErrorApi('validacion', 'Revisa los campos marcados.'), { errores })
  return { nombre, prefijo }
}

// POST /areas
export async function crearArea(d) {
  await espera(450)
  const area = { id: Math.max(0, ...areas.map((a) => a.id)) + 1, ...validarArea(d), activo: true }
  areas = [...areas, area]
  return copia(area)
}

// PUT /areas/:id · si cambia el prefijo (solo sin tareas), las cuentas del área se actualizan
export async function editarArea(id, d) {
  await espera(450)
  const area = areas.find((a) => a.id === id)
  const cambios = validarArea(d, id)
  if (cambios.prefijo !== area.prefijo) {
    if (tareas.some((t) => t.area === area.prefijo)) throw new ErrorApi('validacion', 'El prefijo no se puede cambiar porque el área ya tiene tareas.')
    usuarios.forEach((u) => { if (u.area === area.prefijo) u.area = cambios.prefijo })
  }
  areas = areas.map((a) => (a.id === id ? { ...a, ...cambios } : a))
  return copia(areas.find((a) => a.id === id))
}

// PATCH /areas/:id/estado · el área sale de los selectores; sus tareas y su prefijo se conservan
export async function cambiarEstadoArea(id, activo) {
  await espera(400)
  areas = areas.map((a) => (a.id === id ? { ...a, activo } : a))
  return copia(areas.find((a) => a.id === id))
}

// Tipos de entregable con el número de tareas que los usan.
export async function listarTiposAdmin() {
  await espera(200)
  return tipos.map((t) => ({ ...copia(t), tareas: tareas.filter((x) => x.tipo === t.nombre).length }))
}

function validarTipo(d, id = null) {
  const errores = {}
  const nombre = d.nombre?.trim() ?? ''
  const entero = (v) => Number.isInteger(Number(v)) && Number(v) > 0
  if (!nombre) errores.nombre = 'Escribe el nombre del tipo.'
  else if (tipos.some((t) => t.nombre.toLowerCase() === nombre.toLowerCase() && t.id !== id)) errores.nombre = 'Ya existe un tipo con este nombre.'
  if (!entero(d.horasEntrega)) errores.horasEntrega = 'Escribe un número entero de horas mayor que 0.'
  if (!entero(d.horasAjuste)) errores.horasAjuste = 'Escribe un número entero de horas mayor que 0.'
  if (!entero(d.maxRondas) || Number(d.maxRondas) > 10) errores.maxRondas = 'Escribe un número entre 1 y 10.'
  if (Object.keys(errores).length) throw Object.assign(new ErrorApi('validacion', 'Revisa los campos marcados.'), { errores })
  return { nombre, horasEntrega: Number(d.horasEntrega), horasAjuste: Number(d.horasAjuste), maxRondas: Number(d.maxRondas) }
}

// POST /tipos-entregable
export async function crearTipo(d) {
  await espera(450)
  const tipo = { id: Math.max(0, ...tipos.map((t) => t.id)) + 1, ...validarTipo(d), activo: true }
  tipos = [...tipos, tipo]
  return copia(tipo)
}

// PUT /tipos-entregable/:id · el nombre no cambia si ya hay tareas de ese tipo (las tareas lo guardan por nombre)
export async function editarTipo(id, d) {
  await espera(450)
  const tipo = tipos.find((t) => t.id === id)
  const cambios = validarTipo(d, id)
  if (cambios.nombre !== tipo.nombre && tareas.some((t) => t.tipo === tipo.nombre)) {
    throw new ErrorApi('validacion', 'El nombre no se puede cambiar porque ya hay tareas de este tipo.')
  }
  tipos = tipos.map((t) => (t.id === id ? { ...t, ...cambios } : t))
  return copia(tipos.find((t) => t.id === id))
}

// PATCH /tipos-entregable/:id/estado
export async function cambiarEstadoTipo(id, activo) {
  await espera(400)
  tipos = tipos.map((t) => (t.id === id ? { ...t, activo } : t))
  return copia(tipos.find((t) => t.id === id))
}

// Implementación de la capa de servicios contra la API REST (/api/v1).
// Convierte las respuestas del backend a los mismos objetos que usan las vistas con los datos de prueba,
// así las vistas no dependen de si el sistema corre en modo demo o con el backend.
import { ErrorApi, RESULTADOS_REVISION } from './apiDemo'
import { ahora, horasEntre } from '../utils'
import { CAUSAS_AJUSTE } from '../data/catalogos'

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '')
const CLAVE_SESION = 'traceapp.token'
// Contraseña temporal de las cuentas nuevas (se muestra al administrador en el formulario).
const CLAVE_TEMPORAL = 'TraceApp2026'

// ---------------------------------------------------------------------------
// Cliente HTTP

const token = () => sessionStorage.getItem(CLAVE_SESION)

const codigoError = (status) => ({ 400: 'validacion', 401: 'sesion', 403: 'permiso', 404: 'no_encontrada', 409: 'estado' }[status] ?? 'servidor')

async function pedir(metodo, ruta, cuerpo, { publico = false } = {}) {
  let r
  try {
    r = await fetch(`${BASE}${ruta}`, {
      method: metodo,
      headers: {
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token() && !publico ? { Authorization: `Bearer ${token()}` } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    })
  } catch {
    throw new ErrorApi('red', 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.')
  }
  const json = await r.json().catch(() => ({}))
  if (r.status === 401 && !publico) {
    // Sesión vencida, revocada o cuenta desactivada: se vuelve al inicio de sesión
    sessionStorage.removeItem(CLAVE_SESION)
    yo = null
    if (!window.location.pathname.startsWith('/login')) window.location.assign('/login')
    throw new ErrorApi('sesion', 'Tu sesión terminó. Inicia sesión de nuevo.')
  }
  if (!r.ok || json.ok === false) {
    const error = new ErrorApi(codigoError(r.status), json.error || 'No se pudo completar la acción. Inténtalo de nuevo.')
    if (json.errores) error.errores = json.errores
    throw error
  }
  return json
}

const get = (ruta) => pedir('GET', ruta)
const post = (ruta, cuerpo = {}) => pedir('POST', ruta, cuerpo)
const patch = (ruta, cuerpo = {}) => pedir('PATCH', ruta, cuerpo)
const put = (ruta, cuerpo = {}) => pedir('PUT', ruta, cuerpo)

// Renombra las claves de errores por campo del backend a las del formulario
const conErrores = (fn, mapa) => async (...args) => {
  try {
    return await fn(...args)
  } catch (e) {
    if (e.errores) e.errores = Object.fromEntries(Object.entries(e.errores).map(([k, v]) => [mapa[k] ?? k, v]))
    throw e
  }
}

// ---------------------------------------------------------------------------
// Conversión de valores entre el backend y la interfaz

const ROL = { ADM: 'administrador_allianz', AGE: 'agencia', REV: 'revisor', SOL: 'solicitante' }
const ROL_API = Object.fromEntries(Object.entries(ROL).map(([k, v]) => [v, k]))
const ESTADO = {
  pendiente_aceptacion: 'por_aceptar', inicio: 'inicio', en_proceso: 'en_proceso', en_revision: 'en_revision',
  correccion: 'correccion', finalizada: 'finalizado', rechazada: 'rechazada',
  cerrada_incumplimiento: 'cerrada_incumplimiento', cancelada: 'cancelada',
}
const ESTADO_API = Object.fromEntries(Object.entries(ESTADO).map(([k, v]) => [v, k]))
const CAUSA = { revision_marca: 'error_agencia', inconsistencia_brief: 'solicitud_poco_clara', cambio_alcance: 'cambio_alcance' }
const CAUSA_API = Object.fromEntries(Object.entries(CAUSA).map(([k, v]) => [v, k]))
const DECISION = { visto_bueno: 'visto_bueno', sugerir_ajustes: 'ajustes' }
const CARGO_POR_ROL = { ADM: 'Administrador Allianz', AGE: 'Agencia', REV: 'Jefe de área', SOL: 'Solicitante' }

// Fecha ISO del servidor → 'YYYY-MM-DDTHH:mm' en hora local (formato que usan las vistas)
const local = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const tamanoTexto = (bytes) => {
  if (bytes == null) return ''
  const n = Number(bytes)
  return n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
}
const extension = (nombre) => (String(nombre).includes('.') ? nombre.split('.').pop().toUpperCase() : '')

const usuarioDe = (u) => ({
  id: u.id,
  nombre: u.nombre,
  correo: u.email ?? '',
  rol: ROL[u.rol] ?? u.rol,
  area: u.area_prefijo ?? null,
  cargo: u.cargo || CARGO_POR_ROL[u.rol] || '',
  activo: u.activo,
  ultimoAcceso: local(u.ultimo_acceso),
  coordinacion: false,
  debeCambiarClave: Boolean(u.debe_cambiar_password),
})

const tipoDe = (t) => ({
  id: t.id, nombre: t.nombre, horasEntrega: t.ans_entrega_h, horasAjuste: t.ans_ajuste_h, maxRondas: t.max_rondas,
  activo: t.activo !== false, tareas: t.total_tareas ?? 0,
})

const areaDe = (a) => ({
  id: a.id, nombre: a.nombre, prefijo: a.prefijo, activo: a.activo, tareas: a.total_tareas ?? 0, usuarios: a.total_usuarios ?? 0,
})

// Etiqueta de SLA a partir del plazo y la aceptación (el servidor guarda los datos, la etiqueta se calcula)
function slaDe({ estado, aceptadaEn: aceptada, fechaCreacion, fechaLimite, horas, ultimaEntrega, cierre }) {
  if (['por_aceptar', 'rechazada'].includes(estado)) return 'no_iniciado'
  // Datos antiguos sin fecha de aceptación: el plazo se cuenta desde la creación
  const aceptadaEn = aceptada ?? fechaCreacion
  if (!aceptadaEn) return 'no_iniciado'
  const limite = fechaLimite?.length > 10 ? fechaLimite : `${fechaLimite}T23:59`
  if (estado === 'finalizado') return (ultimaEntrega ?? cierre ?? ahora()) <= limite ? 'entregada' : 'vencida'
  const hoy = ahora()
  if (hoy > limite) return 'vencida'
  if (horasEntre(hoy, limite) < 24) return 'vence_manana'
  if (horas && horasEntre(aceptadaEn, hoy) / horas >= 0.8) return 'por_vencer'
  return 'en_tiempo'
}

// Tarea del backend → tarea de la interfaz
const uuidPorCodigo = new Map()
function tareaDe(t) {
  const brief = t.brief ?? {}
  const id = t.codigo || t.id
  uuidPorCodigo.set(id, t.id)
  const estado = ESTADO[t.estado] ?? t.estado
  const archivoBrief = (t.archivos ?? []).filter((a) => a.tipo === 'brief').sort((a, b) => b.version - a.version)[0]
  const aceptadaEn = local(t.fecha_aceptacion)
  const tarea = {
    id,
    uuid: t.id,
    nombre: t.nombre,
    tipo: t.tipo_nombre,
    area: t.area_prefijo ?? null,
    prioridad: t.prioridad,
    estado,
    responsable: t.responsable_id,
    responsableAllianz: t.creado_por ?? t.solicitante_id,
    fechaCreacion: local(t.fecha_ingreso),
    fechaLimite: String(t.fecha_estimada ?? '').slice(0, 10),
    ronda: t.total_rondas ?? (t.rondas_ajuste ?? []).length,
    descripcion: brief.descripcion ?? '',
    objetivo: brief.objetivo ?? '',
    instrucciones: brief.instrucciones ?? '',
    justificacion: brief.justificacion ?? '',
    brief: archivoBrief
      ? { nombre: archivoBrief.nombre, tamano: tamanoTexto(archivoBrief.tamano_bytes), tipo: extension(archivoBrief.nombre), archivoId: archivoBrief.id }
      : brief.archivo ?? null,
  }
  tarea.sla = slaDe({
    estado, aceptadaEn, fechaCreacion: tarea.fechaCreacion, fechaLimite: tarea.fechaLimite, horas: t.ans_snapshot?.ans_entrega_h,
    ultimaEntrega: local(t.ultima_entrega_at), cierre: local(t.fecha_cierre),
  })
  return tarea
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
async function uuidDe(id) {
  if (UUID.test(id)) return id
  if (uuidPorCodigo.has(id)) return uuidPorCodigo.get(id)
  const { data } = await get(`/tareas?q=${encodeURIComponent(id)}&limit=100`)
  const t = data.find((x) => x.codigo === id)
  if (!t) throw new ErrorApi('no_encontrada', 'La tarea no existe o fue eliminada.')
  uuidPorCodigo.set(id, t.id)
  return t.id
}

// ---------------------------------------------------------------------------
// Caches de catálogos (se refrescan al crear o editar)

let yo = null
let cacheUsuarios = null
let cacheAreas = null
let cacheTipos = null

async function directorio() {
  if (!cacheUsuarios) cacheUsuarios = get('/usuarios').then((r) => r.data).catch((e) => { cacheUsuarios = null; throw e })
  return cacheUsuarios
}
async function areasTodas() {
  if (!cacheAreas) cacheAreas = get(`/areas${yo?.rol === 'administrador_allianz' ? '?todas=true' : ''}`).then((r) => r.data).catch((e) => { cacheAreas = null; throw e })
  return cacheAreas
}
async function tiposTodos() {
  if (!cacheTipos) cacheTipos = get('/tipos-entregable').then((r) => r.data).catch((e) => { cacheTipos = null; throw e })
  return cacheTipos
}
const nombreDe = (usuarios, id) => usuarios.find((u) => u.id === id)?.nombre ?? ''

// ---------------------------------------------------------------------------
// Archivos: registro + subida a la URL firmada

async function subirArchivo(tareaUuid, archivo, tipo, descripcion = null) {
  const file = archivo?.archivo
  const { data, upload_url: url } = await post(`/tareas/${tareaUuid}/archivos`, {
    nombre: file?.name ?? archivo.nombre, tipo, descripcion,
    tamano_bytes: file?.size ?? null, mime: file?.type || null,
  })
  if (file) {
    let r
    try {
      r = await fetch(url, { method: 'PUT', body: file, headers: file.type ? { 'Content-Type': file.type } : {} })
    } catch {
      r = null
    }
    if (!r?.ok) throw new ErrorApi('archivo', `No se pudo subir «${archivo.nombre}». Inténtalo de nuevo.`)
  }
  return data
}

// Sube los adjuntos nuevos (los que traen el File) y devuelve sus datos para guardarlos en el mensaje
async function subirAdjuntos(tareaUuid, adjuntos = []) {
  const resultado = []
  for (const a of adjuntos) {
    if (a.archivo) {
      const arch = await subirArchivo(tareaUuid, a, 'adjunto_chat')
      resultado.push({ nombre: a.nombre, tipo: a.tipo, tamano: a.tamano, archivoId: arch.id })
    } else {
      const { archivo, ...resto } = a
      resultado.push(resto)
    }
  }
  return resultado
}

export async function urlDescarga(archivoId) {
  const { url } = await get(`/archivos/${archivoId}/url`)
  return url
}

// ---------------------------------------------------------------------------
// Sesión

export async function iniciarSesion(correo, clave) {
  try {
    const r = await pedir('POST', '/auth/login', { email: correo.trim(), password: clave }, { publico: true })
    sessionStorage.setItem(CLAVE_SESION, r.token)
    cacheUsuarios = null; cacheAreas = null; cacheTipos = null
    yo = usuarioDe(r.usuario)
    return { token: r.token, usuario: yo }
  } catch (e) {
    if (e.codigo === 'sesion' || e.codigo === 'validacion') {
      throw new ErrorApi('credenciales', 'Correo o contraseña incorrectos, o la cuenta está desactivada. Verifica tus datos o comunícate con el Administrador de Allianz.')
    }
    throw e
  }
}

export async function usuarioActual() {
  const { data } = await get('/auth/me')
  yo = usuarioDe(data)
  return yo
}

// Cambia la contraseña propia (pide la actual). Quita la marca de contraseña temporal.
export const cambiarContrasena = conErrores(async (actual, nueva) => {
  await post('/auth/cambiar-password', { actual, nueva })
  if (yo) yo = { ...yo, debeCambiarClave: false }
  return yo
}, {})

// El administrador genera una contraseña temporal para otra cuenta; se muestra una sola vez.
export async function restablecerContrasena(id) {
  const { data } = await post(`/usuarios/${id}/restablecer-password`)
  cacheUsuarios = null
  return data.password_temporal
}

export async function cerrarSesion() {
  try { await post('/auth/logout') } catch { /* la sesión local se cierra igual */ }
  yo = null; cacheUsuarios = null; cacheAreas = null; cacheTipos = null
}

// ---------------------------------------------------------------------------
// Tareas y catálogos

export async function listarTareas() {
  const todas = []
  let cursor = null
  do {
    const r = await get(`/tareas?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`)
    todas.push(...r.data)
    cursor = r.next_cursor
  } while (cursor)
  return todas.map(tareaDe)
}

export async function listarTiposEntregable() {
  return (await tiposTodos()).map(tipoDe)
}

export async function listarResponsablesAgencia() {
  return (await directorio()).filter((u) => u.rol === 'AGE' && u.activo).map(usuarioDe)
}

export async function listarAreas(todas = false) {
  const areas = (await areasTodas()).map(areaDe)
  return todas ? areas : areas.filter((a) => a.activo)
}

export async function crearTarea(d) {
  const [areas, tipos] = await Promise.all([areasTodas(), tiposTodos()])
  const area = areas.find((a) => a.prefijo === d.area)
  const tipo = tipos.find((t) => t.nombre === d.tipo)
  if (!area || !tipo) throw new ErrorApi('validacion', 'Selecciona un área y un tipo de entregable válidos.')
  const { data } = await post('/tareas', {
    nombre: d.nombre.trim(),
    tipo_id: tipo.id,
    area_id: area.id,
    responsable_id: d.responsable,
    prioridad: d.prioridad,
    fecha_estimada: d.fechaLimite.slice(0, 10),
    brief: {
      descripcion: d.descripcion, objetivo: d.objetivo, instrucciones: d.instrucciones, justificacion: d.justificacion,
      archivo: d.brief ? { nombre: d.brief.nombre, tamano: d.brief.tamano, tipo: d.brief.tipo } : null,
    },
  })
  if (d.brief?.archivo) await subirArchivo(data.id, d.brief, 'brief', 'Brief original')
  cacheAreas = null; cacheTipos = null
  return tareaDe({ ...data, tipo_nombre: tipo.nombre, area_prefijo: area.prefijo, total_rondas: 0 })
}

async function tareaBasica(uuid) {
  const { data } = await get(`/tareas/${uuid}`)
  return tareaDe({ ...data, total_rondas: data.rondas_ajuste?.length ?? 0 })
}

export async function cancelarTarea(id, motivo) {
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo de la cancelación es obligatorio.')
  const uuid = await uuidDe(id)
  await post(`/tareas/${uuid}/cancelar`, { motivo: motivo.trim() })
  return { ...(await tareaBasica(uuid)), canceladaEn: ahora(), canceladaPor: yo?.id, motivoCancelacion: motivo.trim() }
}

export async function cambiarPrioridad(id, prioridad, motivo) {
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo del cambio es obligatorio.')
  const uuid = await uuidDe(id)
  await patch(`/tareas/${uuid}/prioridad`, { prioridad, motivo: motivo.trim() })
  return tareaBasica(uuid)
}

// ---------------------------------------------------------------------------
// Detalle de tarea: se arma con la tarea, su historial y, según el rol, chat, notas, revisiones y borrador

// Las comparaciones usan la marca de tiempo completa (ts): varias acciones pueden caer en el mismo minuto
const ms = (iso) => (iso ? new Date(iso).getTime() : 0)
const ultimaVersionAntes = (entregas, ts) => entregas.filter((e) => e.ts <= ts).at(-1)?.version ?? null
const rondasAntes = (rondas, ts) => rondas.filter((r) => r.ts <= ts).length

function construirDetalle({ t, eventos, usuarios, comentarios = [], notasInternas = [], revisiones = [], borrador = null }) {
  const tarea = tareaDe({ ...t, total_rondas: t.rondas_ajuste?.length ?? 0 })
  const nombre = (id, respaldo = '') => nombreDe(usuarios, id) || respaldo

  const rondasBase = (t.rondas_ajuste ?? []).map((r) => ({ numero: r.numero, fecha: local(r.solicitada_at), ts: ms(r.solicitada_at), causa: CAUSA[r.causa] ?? r.causa, descripcion: r.paquete }))
  const entregas = (t.archivos ?? [])
    .filter((a) => a.tipo === 'entregable')
    .sort((a, b) => a.version - b.version)
    .map((a) => {
      const fecha = local(a.created_at)
      const ts = ms(a.created_at)
      return {
        ts, version: a.version, ronda: Math.max(rondasAntes(rondasBase, ts), 1), archivo: a.nombre, tipo: extension(a.nombre),
        tamano: tamanoTexto(a.tamano_bytes), fecha, descripcion: a.descripcion || `Versión ${a.version}`, autor: a.cargado_por, archivoId: a.id,
      }
    })
  const ultima = entregas.at(-1)
  if (ultima && tarea.estado === 'en_revision') {
    ultima.resumen = `${ultima.descripcion}. Enviada el ${ultima.fecha.slice(8, 10)}/${ultima.fecha.slice(5, 7)} a las ${ultima.fecha.slice(11, 16)}. Pendiente de revisión de Allianz.`
  }

  const rondas = rondasBase.map((r) => {
    const siguiente = entregas.find((e) => e.ts >= r.ts)
    const pendiente = siguiente && siguiente === ultima && tarea.estado === 'en_revision'
    return {
      ...r,
      version: ultimaVersionAntes(entregas, r.ts),
      resultado: siguiente ? `Entregado en v${siguiente.version}${pendiente ? ' · Pendiente de revisión' : ''}` : `Pendiente de nueva entrega · Ronda de ajuste ${r.numero}`,
    }
  })

  // Línea de tiempo, pausas, cierre y rechazo a partir de la bitácora
  const linea = []
  const pausas = []
  let pausa = null
  let cierre = null
  let rechazo = null
  let cancelacion = null
  const envios = []
  for (const e of eventos) {
    const fecha = local(e.created_at)
    const quien = nombre(e.actor_id, e.actor_nombre)
    const d = e.detalle ?? {}
    const agregar = (titulo, detalle, tipo = 'principal') => linea.push({ fecha, ts: ms(e.created_at), titulo, detalle, tipo })
    switch (e.tipo) {
      case 'TAREA_CREADA': agregar('Tarea creada · Por aceptar', `${quien} registra el brief original.`); break
      case 'TAREA_REENVIADA': agregar('Tarea reenviada · Por aceptar', `${quien} corrige el brief y la reenvía.`); break
      case 'TAREA_ACEPTADA': agregar('Aceptación de la agencia → Inicio', `${quien} acepta. Comienza el SLA.`); break
      case 'TAREA_RECHAZADA':
        rechazo = { causa: d.causa, fecha, por: e.actor_id }
        agregar('Tarea rechazada por la agencia', `${quien} · ${d.causa}`, 'ajuste'); break
      case 'CAMBIO_ESTADO':
        if (d.nuevo_estado === 'en_proceso') agregar('Producción iniciada → En proceso', `${quien} inicia la producción.`)
        break
      case 'ENTREGABLE_CARGADO': {
        const ent = entregas.find((x) => x.version === d.version)
        if (ent) agregar(`Entrega v${ent.version} → En revisión`, `Ronda de ajuste ${ent.ronda} · ${ent.archivo}${ent.tamano ? ` · ${ent.tamano}` : ''}`)
        break
      }
      case 'CAMBIO_PRIORIDAD': agregar(`Prioridad: ${d.prioridad}`, d.motivo ?? ''); break
      case 'SLA_PAUSADO':
        pausa = { desde: fecha, motivo: d.motivo, por: e.actor_id }
        agregar('SLA en pausa', `${quien} · ${d.motivo}`, 'ajuste'); break
      case 'SLA_REANUDADO':
        if (pausa) { pausas.push({ ...pausa, hasta: fecha }); pausa = null }
        agregar('SLA reanudado', `${quien} reanuda el tiempo de producción.`); break
      case 'REVISORES_ASIGNADOS':
        for (const jefe of d.revisor_ids ?? []) {
          envios.push({ jefe, version: d.version, ronda: d.ronda ?? tarea.ronda, indicaciones: d.indicaciones ?? '', enviadaEn: fecha, enviadaPor: e.actor_id, archivoId: d.archivo_id })
          agregar(`Enviada al Jefe de área · v${d.version ?? ''}`, `${quien} envía la entrega a ${nombre(jefe, 'el Jefe de área')}.`)
        }
        break
      case 'RONDA_AJUSTE_ABIERTA':
        agregar('Ajustes solicitados → Corrección', `Ronda de ajuste ${d.numero} · ${CAUSAS_AJUSTE[CAUSA[d.causa]] ?? ''} · Paquete enviado por ${quien}.`, 'ajuste'); break
      case 'TAREA_APROBADA':
        cierre = { comentario: d.comentario ?? '', fecha, por: e.actor_id }
        agregar(`Entrega v${ultima?.version ?? ''} aprobada → Finalizado`, `${quien} cierra la tarea.`, 'aprobacion'); break
      case 'CERRADA_INCUMPLIMIENTO': agregar('Cerrada por incumplimiento', d.motivo ?? '', 'ajuste'); break
      case 'TAREA_CANCELADA':
        cancelacion = { canceladaEn: fecha, canceladaPor: e.actor_id, motivoCancelacion: d.motivo }
        agregar('Tarea cancelada', `${quien} · ${d.motivo}`, 'ajuste'); break
      default: break
    }
  }

  // Respuestas del Jefe de área (cada revisión es sobre un archivo)
  const notas = []
  const listaRevisiones = envios.map((envio) => {
    const r = revisiones.find((x) => x.revisor_id === envio.jefe && x.archivo_id === envio.archivoId)
    if (!r) return { ...envio, estado: 'pendiente' }
    const resultado = DECISION[r.decision]
    return { ...envio, estado: resultado, respondidaEn: local(r.created_at) }
  })
  for (const r of revisiones) {
    const fecha = local(r.created_at)
    const resultado = DECISION[r.decision]
    notas.push({ autor: r.revisor_id, fecha, ts: ms(r.created_at), ronda: Math.max(rondasAntes(rondasBase, ms(r.created_at)), 1), version: r.archivo_version, resultado, texto: r.nota || 'Visto bueno sin observaciones.' })
    linea.push({ fecha, ts: ms(r.created_at), titulo: `Revisión del Jefe de área · ${RESULTADOS_REVISION[resultado]}`, detalle: `${nombre(r.revisor_id, r.revisor_nombre)} responde sobre v${r.archivo_version}.`, tipo: 'principal' })
  }
  linea.sort((a, b) => a.ts - b.ts)
  notas.sort((a, b) => a.ts - b.ts)
  const ultimaRevision = listaRevisiones.at(-1)
  const revisionActual = ultimaRevision && ultima && ultimaRevision.version === ultima.version && tarea.estado === 'en_revision' ? ultimaRevision : null

  const mensajes = comentarios.map((c) => {
    const fecha = local(c.created_at)
    const ts = ms(c.created_at)
    return {
      autor: c.actor_id, fecha, ronda: Math.max(rondasAntes(rondasBase, ts), 1), version: ultimaVersionAntes(entregas, ts),
      texto: c.mensaje ?? '', adjuntos: c.adjuntos ?? [], ...(c.paquete ? { paquete: true } : {}),
    }
  })

  return {
    ...tarea,
    ...(cancelacion ?? {}),
    aceptadaEn: local(t.fecha_aceptacion),
    corteSla: tarea.estado === 'finalizado' ? cierre?.fecha ?? local(t.fecha_cierre) : null,
    audiencia: t.brief?.audiencia ?? '',
    instruccionesExtra: t.brief?.instruccionesExtra ?? '',
    entregas,
    rondas,
    eventos: linea,
    mensajes,
    notas,
    notasInternas: notasInternas.map((n) => ({ autor: n.actor_id, fecha: local(n.created_at), ronda: Math.max(rondasAntes(rondasBase, ms(n.created_at)), 1), texto: n.texto })),
    revisiones: listaRevisiones,
    revision: revisionActual,
    borrador,
    pausa,
    pausas,
    cierre,
    rechazo,
  }
}

async function detalleCompleto(uuid) {
  const rol = yo?.rol
  const esAdm = rol === 'administrador_allianz'
  const [t, historial, usuarios, comentarios, notasInternas, revisiones, borrador] = await Promise.all([
    get(`/tareas/${uuid}`).then((r) => r.data),
    get(`/tareas/${uuid}/historial`).then((r) => r.data),
    directorio(),
    esAdm || rol === 'agencia' ? get(`/tareas/${uuid}/comentarios`).then((r) => r.data) : [],
    esAdm ? get(`/tareas/${uuid}/notas-internas`).then((r) => r.data) : [],
    esAdm || rol === 'revisor' ? get(`/tareas/${uuid}/revisiones`).then((r) => r.data) : [],
    esAdm ? get(`/tareas/${uuid}/ajustes/borrador`).then((r) => r.data) : null,
  ])
  return construirDetalle({
    t, eventos: historial.eventos, usuarios, comentarios, notasInternas, revisiones,
    borrador: borrador ? { causa: CAUSA[borrador.causa] ?? borrador.causa ?? '', mensaje: borrador.mensaje ?? '', adjuntos: borrador.adjuntos ?? [], guardadoEn: local(borrador.guardado_at) } : null,
  })
}

export async function obtenerTarea(id) {
  return detalleCompleto(await uuidDe(id))
}

export async function listarUsuarios() {
  return (await directorio()).map(usuarioDe)
}

export async function listarJefesArea() {
  return (await directorio()).filter((u) => u.rol === 'REV' && u.activo).map(usuarioDe)
}

export async function enviarAJefe(id, jefeId, indicaciones) {
  const uuid = await uuidDe(id)
  const { data } = await post(`/tareas/${uuid}/asignar-revisores`, { revisor_ids: [jefeId], indicaciones: indicaciones.trim() })
  const d = data?.detalle ?? {}
  return { jefe: jefeId, version: d.version, ronda: d.ronda, indicaciones: indicaciones.trim(), enviadaEn: local(data?.created_at) ?? ahora(), enviadaPor: yo?.id, estado: 'pendiente' }
}

export async function aprobarTarea(id, comentario) {
  const uuid = await uuidDe(id)
  await post(`/tareas/${uuid}/aprobar`, { comentario: comentario?.trim() ?? '' })
  return detalleCompleto(uuid)
}

export async function enviarMensaje(id, texto, adjuntos = []) {
  const uuid = await uuidDe(id)
  const subidos = await subirAdjuntos(uuid, adjuntos)
  const { data } = await post(`/tareas/${uuid}/comentarios`, { mensaje: texto.trim(), adjuntos: subidos })
  return { autor: yo?.id, fecha: local(data.created_at), texto: texto.trim(), adjuntos: subidos }
}

export async function agregarNotaInterna(id, texto) {
  const uuid = await uuidDe(id)
  const { data } = await post(`/tareas/${uuid}/notas-internas`, { texto: texto.trim() })
  return { autor: data.actor_id, fecha: local(data.created_at), texto: data.texto }
}

export async function guardarBorradorAjustes(id, borrador) {
  const uuid = await uuidDe(id)
  const adjuntos = await subirAdjuntos(uuid, borrador.adjuntos)
  const { data } = await put(`/tareas/${uuid}/ajustes/borrador`, { causa: CAUSA_API[borrador.causa] ?? null, mensaje: borrador.mensaje, adjuntos })
  return { causa: CAUSA[data.causa] ?? '', mensaje: data.mensaje, adjuntos: data.adjuntos ?? [], guardadoEn: local(data.guardado_at) }
}

export async function solicitarAjustes(id, { causa, mensaje, adjuntos }) {
  if (!causa || !mensaje?.trim()) throw new ErrorApi('validacion', 'La causa y el mensaje son obligatorios.')
  const uuid = await uuidDe(id)
  const subidos = await subirAdjuntos(uuid, adjuntos)
  // El paquete queda en el chat de la ronda que se cierra y abre la siguiente ronda (la tarea pasa a Corrección)
  await post(`/tareas/${uuid}/comentarios`, { mensaje: mensaje.trim(), adjuntos: subidos, paquete: true })
  await post(`/tareas/${uuid}/ajustes`, { causa: CAUSA_API[causa], notas_adicionales: mensaje.trim(), revision_ids: [] })
  return detalleCompleto(uuid)
}

// ---------------------------------------------------------------------------
// Agencia

export async function aceptarTarea(id) {
  const uuid = await uuidDe(id)
  await post(`/tareas/${uuid}/aceptar`)
  return detalleCompleto(uuid)
}

export async function rechazarTarea(id, causa) {
  if (!causa?.trim()) throw new ErrorApi('validacion', 'La causa es obligatoria para rechazar la tarea.')
  const uuid = await uuidDe(id)
  await post(`/tareas/${uuid}/rechazar`, { causa: causa.trim() })
  return detalleCompleto(uuid)
}

export async function cambiarEstado(id, estado) {
  const uuid = await uuidDe(id)
  await post(`/tareas/${uuid}/estado`, { estado: ESTADO_API[estado] ?? estado })
  return detalleCompleto(uuid)
}

export async function pausarSla(id, motivo) {
  if (!motivo?.trim()) throw new ErrorApi('validacion', 'El motivo es obligatorio para pausar el SLA.')
  const uuid = await uuidDe(id)
  await post(`/tareas/${uuid}/sla/pausar`, { motivo: motivo.trim() })
  return detalleCompleto(uuid)
}

export async function reanudarSla(id) {
  const uuid = await uuidDe(id)
  await post(`/tareas/${uuid}/sla/reanudar`)
  return detalleCompleto(uuid)
}

// Nueva versión: registra el entregable, sube el archivo y pasa la tarea a En revisión
export async function subirEntrega(id, { archivo, tipo, tamano, descripcion, file }) {
  const uuid = await uuidDe(id)
  await subirArchivo(uuid, { nombre: archivo, tipo, tamano, archivo: file }, 'entregable', descripcion?.trim() || null)
  await post(`/tareas/${uuid}/estado`, { estado: 'en_revision' })
  return detalleCompleto(uuid)
}

// ---------------------------------------------------------------------------
// Jefe de área

const revisionDe = (r) => ({
  jefe: yo?.id, version: r.version, ronda: r.ronda ?? 1, indicaciones: r.indicaciones ?? '', enviadaEn: local(r.enviada_at),
  enviadaPor: r.enviada_por, estado: r.decision ? DECISION[r.decision] : 'pendiente', respondidaEn: local(r.respondida_at),
  archivoId: r.archivo_id,
})

export async function listarRevisiones() {
  const [{ data: envios }, tareas] = await Promise.all([get('/revisiones'), listarTareas()])
  const vistas = new Set()
  const resultado = []
  for (const envio of envios) {
    if (vistas.has(envio.tarea_id)) continue // la más reciente de cada tarea
    vistas.add(envio.tarea_id)
    const tarea = tareas.find((t) => t.uuid === envio.tarea_id)
    if (tarea) resultado.push({ tarea, revision: revisionDe(envio) })
  }
  return resultado.sort((a, b) => b.revision.enviadaEn.localeCompare(a.revision.enviadaEn))
}

export async function obtenerRevision(id) {
  const uuid = await uuidDe(id)
  const [{ data: envios }, { data: t }] = await Promise.all([get(`/revisiones?tarea_id=${uuid}`), get(`/tareas/${uuid}`)])
  if (!envios.length) throw new ErrorApi('no_encontrada', 'Esta tarea no te fue enviada para revisión.')
  const revision = revisionDe(envios[0])
  const tarea = tareaDe({ ...t, total_rondas: t.rondas_ajuste?.length ?? 0 })
  const archivo = (t.archivos ?? []).find((a) => a.id === envios[0].archivo_id)
  const entrega = archivo
    ? { version: archivo.version, ronda: revision.ronda, archivo: archivo.nombre, tipo: extension(archivo.nombre), tamano: tamanoTexto(archivo.tamano_bytes), fecha: local(archivo.created_at), descripcion: archivo.descripcion || `Versión ${archivo.version}`, autor: archivo.cargado_por, archivoId: archivo.id }
    : null
  const nota = envios[0].decision
    ? { autor: yo?.id, fecha: local(envios[0].respondida_at), ronda: revision.ronda, version: revision.version, resultado: revision.estado, texto: envios[0].nota || 'Visto bueno sin observaciones.' }
    : null
  return { tarea, revision, entrega, nota }
}

export async function responderRevision(id, jefeId, resultado, nota) {
  if (resultado === 'ajustes' && !nota?.trim()) throw new ErrorApi('validacion', 'La nota es obligatoria para sugerir ajustes.')
  const actual = await obtenerRevision(id)
  if (actual.revision.estado !== 'pendiente') throw new ErrorApi('estado', 'Esta revisión ya fue enviada.')
  await put(`/tareas/${actual.tarea.uuid}/revision`, {
    decision: resultado === 'ajustes' ? 'sugerir_ajustes' : 'visto_bueno',
    nota: nota?.trim() ?? '',
    archivo_id: actual.revision.archivoId ?? undefined,
  })
  return obtenerRevision(id)
}

// ---------------------------------------------------------------------------
// Solicitante

export async function listarSolicitudes(area) {
  return (await listarTareas()).filter((t) => t.area === area)
}

export async function obtenerSolicitud(id, area) {
  const uuid = await uuidDe(id)
  const [t, historial, usuarios] = await Promise.all([
    get(`/tareas/${uuid}`).then((r) => r.data),
    get(`/tareas/${uuid}/historial`).then((r) => r.data),
    directorio(),
  ])
  if (area && t.area_prefijo !== area) throw new ErrorApi('no_encontrada', 'La solicitud no existe o no pertenece a tu área.')
  const d = construirDetalle({ t, eventos: historial.eventos, usuarios })
  return {
    ...tareaDe({ ...t, total_rondas: t.rondas_ajuste?.length ?? 0 }),
    aceptadaEn: d.aceptadaEn, cierre: d.cierre, entregas: d.entregas,
    rondas: d.rondas.map(({ causa, ...r }) => r),
    eventos: d.eventos,
  }
}

// ---------------------------------------------------------------------------
// Métricas: cada tarea con su historial (el alcance por rol ya lo aplica el servidor)

export async function listarTareasMetricas() {
  const tareas = await listarTareas()
  const rol = yo?.rol
  const usuarios = await directorio()
  const detalles = await Promise.all(tareas.map(async (tarea) => {
    const [t, historial, revisiones] = await Promise.all([
      get(`/tareas/${tarea.uuid}`).then((r) => r.data),
      get(`/tareas/${tarea.uuid}/historial`).then((r) => r.data),
      rol === 'administrador_allianz' || rol === 'revisor' ? get(`/tareas/${tarea.uuid}/revisiones`).then((r) => r.data) : [],
    ])
    return construirDetalle({ t, eventos: historial.eventos, usuarios, revisiones })
  }))
  return detalles.map((d) => ({
    ...d, revisiones: d.revisiones, pausa: d.pausa ?? null, pausas: d.pausas ?? [], cierre: d.cierre ?? null,
  }))
}

// ---------------------------------------------------------------------------
// Notificaciones

const notificacionDe = (n) => ({
  id: n.id, tipo: n.tipo || 'tarea', tarea: n.tarea_codigo ?? null, titulo: n.titulo, descripcion: n.mensaje, fecha: local(n.created_at), leida: n.leida,
})

export async function listarNotificaciones() {
  const { data } = await get('/notificaciones')
  return data.map(notificacionDe)
}

export async function contarNoLeidas() {
  const { no_leidas: n } = await get('/notificaciones')
  return n
}

export async function marcarLeida(usuario, id = null) {
  if (id == null) await patch('/notificaciones/leer-todas')
  else await patch(`/notificaciones/${id}/leer`)
}

// ---------------------------------------------------------------------------
// Administración: usuarios, áreas y tipos de entregable. Nada se borra: se desactiva.

const ERRORES_USUARIO = { email: 'correo', area_id: 'area' }
const ERRORES_TIPO = { ans_entrega_h: 'horasEntrega', ans_ajuste_h: 'horasAjuste', max_rondas: 'maxRondas' }

export async function listarCuentas() {
  const { data } = await get('/usuarios')
  return data.map(usuarioDe)
}

async function areaIdDe(prefijo) {
  if (!prefijo) return null
  return (await areasTodas()).find((a) => a.prefijo === prefijo)?.id ?? null
}

const cuerpoUsuario = async (d) => ({
  nombre: d.nombre?.trim(), email: d.correo?.trim().toLowerCase(), rol: ROL_API[d.rol], cargo: d.cargo?.trim() || null,
  area_id: ['revisor', 'solicitante'].includes(d.rol) ? await areaIdDe(d.area) : null,
})

export const crearUsuario = conErrores(async (d) => {
  const { data } = await post('/usuarios', { ...(await cuerpoUsuario(d)), password: CLAVE_TEMPORAL })
  cacheUsuarios = null
  return usuarioDe(data)
}, ERRORES_USUARIO)

export const editarUsuario = conErrores(async (id, d) => {
  const { data } = await patch(`/usuarios/${id}`, await cuerpoUsuario(d))
  cacheUsuarios = null
  return usuarioDe(data)
}, ERRORES_USUARIO)

export async function cambiarEstadoUsuario(id, activo) {
  const { data } = await patch(`/usuarios/${id}/estado`, { activo })
  cacheUsuarios = null
  return usuarioDe(data)
}

export async function listarAreasAdmin() {
  const { data } = await get('/areas?todas=true')
  return data.map(areaDe)
}

export const crearArea = conErrores(async (d) => {
  const { data } = await post('/areas', { nombre: d.nombre, prefijo: d.prefijo })
  cacheAreas = null
  return areaDe(data)
}, {})

export const editarArea = conErrores(async (id, d) => {
  const { data } = await patch(`/areas/${id}`, { nombre: d.nombre, prefijo: d.prefijo })
  cacheAreas = null; cacheUsuarios = null
  return areaDe(data)
}, {})

export async function cambiarEstadoArea(id, activo) {
  const { data } = await patch(`/areas/${id}/estado`, { activo })
  cacheAreas = null
  return areaDe(data)
}

export async function listarTiposAdmin() {
  const { data } = await get('/tipos-entregable')
  return data.map(tipoDe)
}

const cuerpoTipo = (d) => ({ nombre: d.nombre?.trim(), ans_entrega_h: Number(d.horasEntrega), ans_ajuste_h: Number(d.horasAjuste), max_rondas: Number(d.maxRondas) })

export const crearTipo = conErrores(async (d) => {
  const { data } = await post('/tipos-entregable', cuerpoTipo(d))
  cacheTipos = null
  return tipoDe(data)
}, ERRORES_TIPO)

export const editarTipo = conErrores(async (id, d) => {
  const { data } = await patch(`/tipos-entregable/${id}`, cuerpoTipo(d))
  cacheTipos = null
  return tipoDe(data)
}, ERRORES_TIPO)

export async function cambiarEstadoTipo(id, activo) {
  const { data } = await patch(`/tipos-entregable/${id}/estado`, { activo })
  cacheTipos = null
  return tipoDe(data)
}


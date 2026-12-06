// Datos de prueba. Reproducen el escenario del prototipo en Figma.
// La contraseña de todas las cuentas de prueba es: TraceApp2026

export const CLAVE_PRUEBA = 'TraceApp2026'

export const usuarios = [
  { id: 1, nombre: 'Laura Gómez', correo: 'laura.gomez@allianz.co', rol: 'administrador_allianz', area: null, cargo: 'Administrador Allianz', activo: true },
  { id: 2, nombre: 'María Castro', correo: 'maria.castro@tbwa.co', rol: 'agencia', area: null, cargo: 'Coordinación de agencia', activo: true, coordinacion: true },
  { id: 3, nombre: 'Andrés Ruiz', correo: 'andres.ruiz@tbwa.co', rol: 'agencia', area: null, cargo: 'Edición de video', activo: true },
  { id: 4, nombre: 'Daniela Moreno', correo: 'daniela.moreno@tbwa.co', rol: 'agencia', area: null, cargo: 'Diseño gráfico', activo: true },
  { id: 5, nombre: 'Camila Torres', correo: 'camila.torres@tbwa.co', rol: 'agencia', area: null, cargo: 'Animación 2D', activo: true },
  { id: 6, nombre: 'Marta López', correo: 'marta.lopez@allianz.co', rol: 'revisor', area: 'MK', cargo: 'Jefe de área', activo: true },
  { id: 7, nombre: 'Julián Mora', correo: 'julian.mora@allianz.co', rol: 'revisor', area: 'TH', cargo: 'Jefe de área', activo: true },
  { id: 8, nombre: 'Sofía Vargas', correo: 'sofia.vargas@allianz.co', rol: 'solicitante', area: 'CV', cargo: 'Solicitante', activo: true },
  { id: 9, nombre: 'Diana Rojas', correo: 'diana.rojas@allianz.co', rol: 'solicitante', area: 'TH', cargo: 'Solicitante', activo: true },
  { id: 10, nombre: 'Carolina Ríos', correo: 'carolina.rios@allianz.co', rol: 'solicitante', area: 'MK', cargo: 'Solicitante', activo: true },
  { id: 11, nombre: 'Paula Díaz', correo: 'paula.diaz@allianz.co', rol: 'solicitante', area: 'MK', cargo: 'Solicitante', activo: false },
  { id: 12, nombre: 'Ricardo Peña', correo: 'ricardo.pena@allianz.co', rol: 'administrador_allianz', area: null, cargo: 'Administrador Allianz', activo: true },
]

// Cuenta que usa cada botón de «Acceso de demostración» en el inicio de sesión.
export const cuentasDemo = {
  administrador_allianz: 'laura.gomez@allianz.co',
  agencia: 'maria.castro@tbwa.co',
  revisor: 'marta.lopez@allianz.co',
  solicitante: 'carolina.rios@allianz.co',
  desactivada: 'paula.diaz@allianz.co',
}

// Catálogo de áreas. Cada área define su prefijo, que forma el ID de sus tareas (MK-201, MK-202…).
// Se administra desde Usuarios › Áreas.
export const areas = [
  { id: 1, nombre: 'Calidad de Vida', prefijo: 'CV', activo: true },
  { id: 2, nombre: 'Marketing', prefijo: 'MK', activo: true },
  { id: 3, nombre: 'Talento Humano', prefijo: 'TH', activo: true },
]

export const tiposEntregable = [
  { id: 1, nombre: 'Video corporativo', horasEntrega: 120, horasAjuste: 48, maxRondas: 3 },
  { id: 2, nombre: 'Video de campaña', horasEntrega: 120, horasAjuste: 48, maxRondas: 3 },
  { id: 3, nombre: 'Video de formación', horasEntrega: 96, horasAjuste: 48, maxRondas: 3 },
  { id: 4, nombre: 'Pieza para redes', horasEntrega: 48, horasAjuste: 24, maxRondas: 3 },
  { id: 5, nombre: 'Animación', horasEntrega: 96, horasAjuste: 48, maxRondas: 3 },
]

const brief = (nombre, tamano = '2,4 MB') => ({ nombre, tamano, tipo: 'PDF' })

// responsable: persona de la agencia · responsableAllianz: administrador que creó la tarea
export const tareas = [
  {
    id: 'CV-102', nombre: 'Jornada de bienestar', tipo: 'Video corporativo', area: 'CV', prioridad: 'alta', estado: 'en_proceso',
    responsable: 4, responsableAllianz: 1, fechaCreacion: '2026-10-27T09:00', fechaLimite: '2026-11-05', sla: 'por_vencer', ronda: 1,
    descripcion: 'Video de la jornada de bienestar para publicar en la intranet.',
    objetivo: 'Video de 90 s, 16:9, Full HD, con subtítulos y cierre de marca Allianz.', instrucciones: '', justificacion: '',
    brief: brief('Brief_Jornada_bienestar.pdf'),
  },
  {
    id: 'MK-204', nombre: 'Campaña seguro de auto', tipo: 'Pieza para redes', area: 'MK', prioridad: 'media', estado: 'en_revision',
    responsable: 4, responsableAllianz: 1, fechaCreacion: '2026-10-30T10:00', fechaLimite: '2026-11-06', sla: 'en_tiempo', ronda: 2,
    descripcion: 'Piezas para redes de la campaña del seguro de auto.',
    objetivo: 'Tres piezas 1:1 y 9:16 con el mensaje principal y el logo vigente.', instrucciones: '', justificacion: '',
    brief: brief('Brief_Seguro_auto.pdf', '1,8 MB'),
  },
  {
    id: 'TH-301', nombre: 'Bienvenida al equipo', tipo: 'Animación', area: 'TH', prioridad: 'baja', estado: 'por_aceptar',
    responsable: 4, responsableAllianz: 12, fechaCreacion: '2026-11-03T08:30', fechaLimite: '2026-11-10', sla: 'no_iniciado', ronda: 0,
    descripcion: 'Animación de bienvenida para nuevos colaboradores.',
    objetivo: 'Animación 2D de 45 s, 16:9, con locución en español.', instrucciones: '', justificacion: '',
    brief: null,
  },
  {
    id: 'MK-205', nombre: 'Lanzamiento vida y salud', tipo: 'Video de campaña', area: 'MK', prioridad: 'alta', estado: 'correccion',
    responsable: 3, responsableAllianz: 1, fechaCreacion: '2026-10-24T11:00', fechaLimite: '2026-11-02', sla: 'vencida', ronda: 2,
    descripcion: 'Video de lanzamiento del seguro de vida y salud.',
    objetivo: 'Video de 30 s, 16:9 y 9:16, con subtítulos y cierre de marca.', instrucciones: '', justificacion: 'Lanzamiento comercial con fecha fija.',
    brief: brief('Brief_Vida_salud.pdf', '3,1 MB'),
  },
  {
    id: 'MK-207', nombre: 'Campaña de seguridad vial', tipo: 'Video de campaña', area: 'MK', prioridad: 'media', estado: 'en_revision',
    responsable: 3, responsableAllianz: 1, fechaCreacion: '2026-11-02T09:00', fechaLimite: '2026-11-07', sla: 'vence_manana', ronda: 3,
    descripcion: 'Producir el video de la campaña de seguridad vial para clientes y colaboradores de Allianz.',
    objetivo: 'Video de 60 s, 16:9, Full HD, MP4 H.264, con subtítulos, música con licencia y cierre de marca Allianz.',
    instrucciones: 'Usar el logo Allianz vigente y un tono cercano, sin imágenes de accidentes.', justificacion: '',
    brief: brief('Brief_Seguridad_vial.pdf'),
  },
  {
    id: 'MK-206', nombre: 'Cierre de campaña digital', tipo: 'Pieza para redes', area: 'MK', prioridad: 'baja', estado: 'finalizado',
    responsable: 3, responsableAllianz: 12, fechaCreacion: '2026-10-28T14:00', fechaLimite: '2026-11-03', sla: 'entregada', ronda: 1,
    descripcion: 'Pieza de cierre de la campaña digital.', objetivo: 'Pieza 1:1 con resultados de la campaña.', instrucciones: '', justificacion: '',
    brief: brief('Brief_Cierre_campana.pdf', '0,9 MB'),
  },
  {
    id: 'TH-302', nombre: 'Seguridad en el trabajo', tipo: 'Video de formación', area: 'TH', prioridad: 'alta', estado: 'en_revision',
    responsable: 5, responsableAllianz: 1, fechaCreacion: '2026-10-29T09:00', fechaLimite: '2026-11-04', sla: 'por_vencer', ronda: 1,
    descripcion: 'Video de formación sobre seguridad en el trabajo.', objetivo: 'Video de 3 min, 16:9, con subtítulos.', instrucciones: '', justificacion: 'Requisito de la auditoría de SST.',
    brief: brief('Brief_SST.pdf', '1,2 MB'),
  },
  {
    id: 'TH-303', nombre: 'Beneficios para tu equipo', tipo: 'Animación', area: 'TH', prioridad: 'media', estado: 'en_proceso',
    responsable: 5, responsableAllianz: 12, fechaCreacion: '2026-10-26T10:00', fechaLimite: '2026-11-02', sla: 'vencida', ronda: 1,
    descripcion: 'Animación sobre los beneficios para colaboradores.', objetivo: 'Animación 2D de 60 s, 16:9.', instrucciones: '', justificacion: '',
    brief: brief('Brief_Beneficios.pdf', '1,5 MB'),
  },
]

export const notificacionesSinLeer = { administrador_allianz: 3, agencia: 2, revisor: 1, solicitante: 1 }

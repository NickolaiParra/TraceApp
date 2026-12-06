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

// Último acceso de cada cuenta en el escenario de ejemplo (V-10 · Usuarios).
export const ultimosAccesos = {
  1: '2026-11-06T08:45', 2: '2026-11-06T08:10', 3: '2026-11-06T09:05', 4: '2026-11-05T17:40', 5: '2026-11-05T16:20',
  6: '2026-11-06T09:35', 7: '2026-11-04T11:00', 8: '2026-11-03T15:30', 9: '2026-11-05T10:15', 10: '2026-11-06T07:50',
  11: '2026-10-21T12:00', 12: '2026-11-05T18:05',
}

// Cuenta que usa cada botón de «Acceso de demostración» en el inicio de sesión.
export const cuentasDemo = {
  administrador_allianz: 'laura.gomez@allianz.co',
  agencia: 'maria.castro@tbwa.co',
  revisor: 'marta.lopez@allianz.co',
  solicitante: 'carolina.rios@allianz.co',
  desactivada: 'paula.diaz@allianz.co',
}

// Áreas de ejemplo (solo con VITE_DATOS_DEMO=true). Cada área define su prefijo, que forma el ID de sus tareas (MK-201, MK-202…).
// Se administra desde Usuarios › Áreas.
export const areas = [
  { id: 1, nombre: 'Calidad de Vida', prefijo: 'CV', activo: true },
  { id: 2, nombre: 'Marketing', prefijo: 'MK', activo: true },
  { id: 3, nombre: 'Talento Humano', prefijo: 'TH', activo: true },
]

export const tiposEntregable = [
  { id: 1, nombre: 'Video corporativo', horasEntrega: 120, horasAjuste: 48, maxRondas: 3, activo: true },
  { id: 2, nombre: 'Video de campaña', horasEntrega: 120, horasAjuste: 48, maxRondas: 3, activo: true },
  { id: 3, nombre: 'Video de formación', horasEntrega: 96, horasAjuste: 48, maxRondas: 3, activo: true },
  { id: 4, nombre: 'Pieza para redes', horasEntrega: 48, horasAjuste: 24, maxRondas: 3, activo: true },
  { id: 5, nombre: 'Animación', horasEntrega: 96, horasAjuste: 48, maxRondas: 3, activo: true },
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
    responsable: 3, responsableAllianz: 1, fechaCreacion: '2026-11-02T09:00', fechaLimite: '2026-11-07T10:00', sla: 'vence_manana', ronda: 3,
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

// Notificaciones de ejemplo (V-02). «para» indica a quién llega: un rol, y opcionalmente un usuario o un área.
export const notificaciones = [
  { id: 1, para: { rol: 'administrador_allianz' }, tipo: 'entrega', tarea: 'MK-207', fecha: '2026-11-06T09:00', leida: false,
    titulo: 'Entrega por aprobar · MK-207', descripcion: 'Andrés Ruiz cargó la v3 (16:9 + adaptación 9:16) de «Campaña de seguridad vial».' },
  { id: 2, para: { rol: 'administrador_allianz' }, tipo: 'revision', tarea: 'MK-207', fecha: '2026-11-06T09:40', leida: false,
    titulo: 'Revisión del Jefe de área · MK-207', descripcion: 'Marta López sugiere ajustes sobre la v3. Su nota está en Comunicación.' },
  { id: 3, para: { rol: 'administrador_allianz' }, tipo: 'comentario', tarea: 'MK-207', fecha: '2026-11-06T09:10', leida: false,
    titulo: 'Comentario nuevo · MK-207', descripcion: 'Andrés Ruiz: «Cargamos el ZIP v3 con ambas proporciones y el cierre acordado».' },
  { id: 4, para: { rol: 'administrador_allianz' }, tipo: 'sla', tarea: 'MK-205', fecha: '2026-11-02T18:00', leida: true,
    titulo: 'SLA vencido · MK-205', descripcion: '«Lanzamiento vida y salud» superó su fecha límite.' },
  { id: 5, para: { rol: 'agencia' }, tipo: 'tarea', tarea: 'TH-301', fecha: '2026-11-03T08:30', leida: false,
    titulo: 'Nueva tarea por aceptar · TH-301', descripcion: 'Allianz creó «Bienvenida al equipo» (Animación). Acéptala o recházala para iniciar el SLA.' },
  { id: 6, para: { rol: 'agencia' }, tipo: 'ajuste', tarea: 'MK-205', fecha: '2026-11-05T15:00', leida: false,
    titulo: 'Nueva ronda de ajuste · MK-205', descripcion: 'Allianz envió el paquete de ajustes de la ronda 2.' },
  { id: 7, para: { rol: 'agencia' }, tipo: 'prioridad', tarea: 'CV-102', fecha: '2026-11-04T12:00', leida: true,
    titulo: 'Prioridad actualizada · CV-102', descripcion: '«Jornada de bienestar» pasó de Media a Alta.' },
  { id: 8, para: { rol: 'revisor', usuario: 6 }, tipo: 'revision', tarea: 'MK-204', fecha: '2026-11-05T10:00', leida: false,
    titulo: 'Entrega para revisar · MK-204', descripcion: 'Allianz te envió la v2 de «Campaña seguro de auto».' },
  { id: 9, para: { rol: 'revisor', usuario: 6 }, tipo: 'revision', tarea: 'MK-207', fecha: '2026-11-06T09:30', leida: true,
    titulo: 'Entrega para revisar · MK-207', descripcion: 'Allianz te envió la v3 de «Campaña de seguridad vial».' },
  { id: 10, para: { rol: 'solicitante', area: 'MK' }, tipo: 'finalizada', tarea: 'MK-206', fecha: '2026-11-03T10:00', leida: false,
    titulo: 'Solicitud finalizada · MK-206', descripcion: '«Cierre de campaña digital» fue aprobada. El material ya está disponible.' },
  { id: 11, para: { rol: 'solicitante', area: 'MK' }, tipo: 'entrega', tarea: 'MK-207', fecha: '2026-11-06T09:00', leida: true,
    titulo: 'Nueva entrega en revisión · MK-207', descripcion: 'La agencia entregó la v3 de «Campaña de seguridad vial».' },
]

// Detalle de las tareas de ejemplo: entregas versionadas, línea de tiempo, rondas de ajuste,
// chat con la agencia y notas privadas del Jefe de área. Las tareas sin detalle aquí
// muestran solo su evento de creación.
export const detalles = {
  'MK-207': {
    aceptadaEn: '2026-11-02T10:00',
    corteSla: '2026-11-06T10:00',
    audiencia: 'Promover hábitos de conducción segura entre clientes y colaboradores de Allianz. La campaña destaca la atención al conducir, el uso del cinturón y el respeto por los límites de velocidad.',
    instruccionesExtra: 'Cierre: «En la vía, tu atención salva vidas». Debe permanecer visible al menos 5 segundos.',
    entregas: [
      { version: 1, ronda: 1, archivo: 'Seguridad_vial_v1.mp4', tipo: 'MP4', tamano: '92 MB', fecha: '2026-11-03T12:00', descripcion: 'Primera propuesta de video 16:9 de 60 s', autor: 3 },
      { version: 2, ronda: 2, archivo: 'Seguridad_vial_v2.mp4', tipo: 'MP4', tamano: '94 MB', fecha: '2026-11-04T16:00', descripcion: 'Logo y subtítulos corregidos sobre v1', autor: 3 },
      { version: 3, ronda: 3, archivo: 'Seguridad_vial_v3.zip', tipo: 'ZIP', tamano: '186 MB', fecha: '2026-11-06T09:00', descripcion: 'Video 16:9 + adaptación 9:16 de 30 s', autor: 3,
        resumen: 'Pieza 16:9 y adaptación vertical 9:16 de 30 s enviadas el 06 nov a las 09:00. Pendiente de revisión de Allianz.' },
    ],
    eventos: [
      { fecha: '2026-11-02T09:00', titulo: 'Tarea creada · Por aceptar', detalle: 'Laura Gómez registra el brief original.', tipo: 'principal' },
      { fecha: '2026-11-02T10:00', titulo: 'Aceptación de la agencia → Inicio', detalle: 'Andrés Ruiz acepta. A continuación inicia el SLA de 120 h.', tipo: 'principal' },
      { fecha: '2026-11-02T10:15', titulo: 'Producción iniciada → En proceso', detalle: 'La agencia inicia el video 16:9 de 60 s.', tipo: 'principal' },
      { fecha: '2026-11-03T12:00', titulo: 'Entrega v1 → En revisión', detalle: 'Ronda de ajuste 1 · Primera propuesta de la agencia.', tipo: 'principal' },
      { fecha: '2026-11-03T14:00', titulo: 'Ajustes solicitados → Corrección', detalle: 'Ronda de ajuste 1 · Error de la agencia: logo y subtítulos.', tipo: 'ajuste' },
      { fecha: '2026-11-04T16:00', titulo: 'Entrega v2 → En revisión', detalle: 'Ronda de ajuste 2 · Se corrigen logo y sincronización.', tipo: 'principal' },
      { fecha: '2026-11-04T17:00', titulo: 'Ajustes solicitados → Corrección', detalle: 'Ronda de ajuste 2 · Solicitud poco clara: aclarar el cierre.', tipo: 'ajuste' },
      { fecha: '2026-11-05T09:00', titulo: 'Aprobación parcial de observaciones', detalle: 'Laura valida logo, subtítulos y texto. No cierra la tarea.', tipo: 'aprobacion' },
      { fecha: '2026-11-05T10:00', titulo: 'Nuevo alcance → En proceso', detalle: 'Ronda de ajuste 3 · Se añade adaptación 9:16 de 30 s.', tipo: 'ajuste' },
      { fecha: '2026-11-06T09:00', titulo: 'Entrega v3 → En revisión', detalle: 'Ronda de ajuste 3 actual · Pendiente de aprobación Allianz.', tipo: 'principal' },
    ],
    rondas: [
      { numero: 1, version: 1, fecha: '2026-11-03T14:00', causa: 'error_agencia', descripcion: 'Corregir el logo del cierre por la versión vigente y sincronizar los subtítulos de 00:12 a 00:18.', resultado: 'Resuelto en v2' },
      { numero: 2, version: 2, fecha: '2026-11-04T17:00', causa: 'solicitud_poco_clara', descripcion: 'Unificar el llamado a la acción: «En la vía, tu atención salva vidas». Mantenerlo visible durante 5 segundos.', resultado: 'Texto aclarado · Validado el 05 nov, 09:00' },
      { numero: 3, version: 3, fecha: '2026-11-05T10:00', causa: 'cambio_alcance', descripcion: 'Añadir una adaptación vertical 9:16 de 30 s para redes, con subtítulos y el mismo cierre de la pieza 16:9.', resultado: 'Entregado en v3 · Pendiente de revisión' },
    ],
    mensajes: [
      { autor: 3, fecha: '2026-11-03T12:05', ronda: 1, version: 1, texto: 'Primera propuesta cargada. Quedamos atentos a sus observaciones.', adjuntos: [] },
      { autor: 1, fecha: '2026-11-03T14:00', ronda: 1, version: 1, texto: 'Enviamos el paquete: actualizar el logo y sincronizar los subtítulos de 00:12 a 00:18.', adjuntos: [{ nombre: 'Observaciones_R1.pdf', tipo: 'PDF', tamano: '2,4 MB' }] },
      { autor: 3, fecha: '2026-11-04T16:05', ronda: 2, version: 2, texto: 'v2 disponible con ambas correcciones. ¿Nos confirman el texto exacto del cierre?', adjuntos: [] },
      { autor: 1, fecha: '2026-11-04T17:00', ronda: 2, version: 2, texto: 'El cierre será «En la vía, tu atención salva vidas», visible por 5 segundos.', adjuntos: [{ nombre: 'Cierre_final.docx', tipo: 'DOCX', tamano: '1,1 MB' }] },
      { autor: 1, fecha: '2026-11-05T10:00', ronda: 3, version: 3, texto: 'Añadimos la adaptación vertical 9:16 de 30 s. Conservamos la fecha límite del 07 nov.', adjuntos: [] },
      { autor: 3, fecha: '2026-11-06T09:10', ronda: 3, version: 3, texto: 'Cargamos el ZIP v3 con ambas proporciones y el cierre acordado. Listo para revisión.', adjuntos: [{ nombre: 'Seguridad_vial_v3.zip', tipo: 'ZIP', tamano: '186 MB' }] },
    ],
    // Notas privadas que envía el Jefe de área al responder la revisión (solo lectura para Allianz).
    notas: [
      { autor: 6, fecha: '2026-11-06T09:40', ronda: 3, version: 3, resultado: 'ajustes', texto: '1. Revisar el contraste del texto en la pieza.\n2. Ajustar la duración final.' },
    ],
    // Notas internas entre administradores de Allianz.
    notasInternas: [
      { autor: 12, fecha: '2026-11-05T11:20', ronda: 3, texto: 'La adaptación 9:16 la pidió Marketing para el lanzamiento en redes del 10 nov.' },
    ],
    // Envíos al Jefe de área y su respuesta (visto_bueno | ajustes). La nota queda en «notas».
    revisiones: [
      { jefe: 6, version: 3, ronda: 3, enviadaEn: '2026-11-06T09:30', enviadaPor: 1, indicaciones: 'Validar contraste y duración de la adaptación 9:16.', estado: 'ajustes', respondidaEn: '2026-11-06T09:40' },
    ],
    // Paquete de ajustes en preparación (V-08), aún sin enviar.
    borrador: {
      causa: 'error_agencia',
      mensaje: 'Sobre la entrega v3, ajustar únicamente la adaptación vertical 9:16 de 30 s:\n\n1. Mejorar el tamaño y contraste del cierre «En la vía, tu atención salva vidas» para que sea legible en móvil. Mantenerlo visible durante 5 segundos.\n\n2. Reubicar los subtítulos de 00:12 a 00:18 dentro del área segura, con un margen inferior mínimo del 10 %.\n\nConservar el contenido y el cierre de la pieza 16:9. Entregar ambas proporciones en un nuevo ZIP para revisión Allianz.',
      adjuntos: [{ nombre: 'Capturas_ajustes_v3_borrador.pdf', tipo: 'PDF', tamano: '740 KB' }],
      guardadoEn: '2026-11-06T09:55',
    },
  },
}

// Revisiones de ejemplo de las tareas que no tienen detalle propio.
export const revisionesDemo = {
  'MK-204': [{ jefe: 6, version: 2, ronda: 2, enviadaEn: '2026-11-05T10:00', enviadaPor: 1, indicaciones: 'Revisar el mensaje principal y el uso del logo.', estado: 'pendiente' }],
  'MK-206': [{ jefe: 6, version: 1, ronda: 1, enviadaEn: '2026-10-31T21:15', enviadaPor: 12, indicaciones: '', estado: 'visto_bueno', respondidaEn: '2026-10-31T22:30' }],
}

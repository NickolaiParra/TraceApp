// Valores cerrados del modelo de datos (Hito 2, numeral 4.1) y textos que muestra la interfaz.

export const ROLES = {
  administrador_allianz: {
    nombre: 'Administrador Allianz',
    seccion: 'Allianz',
    inicio: '/allianz/tablero',
    menu: [
      { a: '/allianz/tablero', texto: 'Tablero', icono: 'tablero', activoEn: '/allianz/tareas/' },
      { a: '/allianz/metricas', texto: 'Métricas', icono: 'metricas' },
      { a: '/allianz/usuarios', texto: 'Usuarios', icono: 'usuarios' },
    ],
  },
  agencia: {
    nombre: 'Agencia',
    seccion: 'Agencia',
    inicio: '/agencia/tablero',
    menu: [
      { a: '/agencia/tablero', texto: 'Tablero', icono: 'tablero', activoEn: '/agencia/tareas/' },
      { a: '/agencia/metricas', texto: 'Métricas', icono: 'metricas' },
    ],
  },
  revisor: {
    nombre: 'Jefe de área',
    seccion: 'Jefe de área',
    inicio: '/jefe/bandeja',
    menu: [
      { a: '/jefe/bandeja', texto: 'Bandeja', icono: 'bandeja', activoEn: '/jefe/tareas/' },
      { a: '/jefe/metricas', texto: 'Métricas', icono: 'metricas' },
    ],
  },
  solicitante: {
    nombre: 'Solicitante',
    seccion: 'Solicitante',
    inicio: '/solicitante/solicitudes',
    menu: [
      { a: '/solicitante/solicitudes', texto: 'Mis solicitudes', icono: 'solicitudes', activoEn: '/solicitante/tareas/' },
      { a: '/solicitante/metricas', texto: 'Métricas', icono: 'metricas' },
    ],
  },
}

export const ESTADOS = {
  por_aceptar: 'Por aceptar',
  inicio: 'Inicio',
  en_proceso: 'En proceso',
  en_revision: 'En revisión',
  correccion: 'Corrección',
  finalizado: 'Finalizado',
  rechazada: 'Rechazada',
  cerrada_incumplimiento: 'Cerrada por incumplimiento',
  cancelada: 'Cancelada',
}

export const PRIORIDADES = { alta: 'Alta', media: 'Media', baja: 'Baja' }

export const SLA = {
  en_tiempo: 'En tiempo',
  por_vencer: 'Por vencer · 80 %',
  vence_manana: 'Vence mañana',
  vencida: 'Vencida',
  entregada: 'Entregada a tiempo',
  no_iniciado: 'No iniciado',
}

// Nombre de la agencia que ve Allianz.
export const NOMBRE_AGENCIA = 'TBWA'

export const CAUSAS_AJUSTE = {
  error_agencia: 'Error de la agencia',
  solicitud_poco_clara: 'Solicitud poco clara',
  cambio_alcance: 'Cambio de alcance',
}


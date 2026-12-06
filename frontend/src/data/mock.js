// Datos de prueba. Reproducen el escenario del prototipo en Figma.
// La contraseña de todas las cuentas de prueba es: TraceApp2026

export const CLAVE_PRUEBA = 'TraceApp2026'

export const usuarios = [
  { id: 1, nombre: 'Laura Gómez', correo: 'laura.gomez@allianz.co', rol: 'administrador_allianz', area: null, cargo: 'Administrador Allianz', activo: true },
  { id: 2, nombre: 'María Castro', correo: 'maria.castro@tbwa.co', rol: 'agencia', area: null, cargo: 'Coordinación de agencia', activo: true },
  { id: 3, nombre: 'Andrés Ruiz', correo: 'andres.ruiz@tbwa.co', rol: 'agencia', area: null, cargo: 'Edición de video', activo: true },
  { id: 4, nombre: 'Daniela Moreno', correo: 'daniela.moreno@tbwa.co', rol: 'agencia', area: null, cargo: 'Diseño gráfico', activo: true },
  { id: 5, nombre: 'Camila Torres', correo: 'camila.torres@tbwa.co', rol: 'agencia', area: null, cargo: 'Animación 2D', activo: true },
  { id: 6, nombre: 'Marta López', correo: 'marta.lopez@allianz.co', rol: 'revisor', area: 'MK', cargo: 'Jefe de área', activo: true },
  { id: 7, nombre: 'Julián Mora', correo: 'julian.mora@allianz.co', rol: 'revisor', area: 'TH', cargo: 'Jefe de área', activo: true },
  { id: 8, nombre: 'Sofía Vargas', correo: 'sofia.vargas@allianz.co', rol: 'solicitante', area: 'CV', cargo: 'Solicitante', activo: true },
  { id: 9, nombre: 'Diana Rojas', correo: 'diana.rojas@allianz.co', rol: 'solicitante', area: 'TH', cargo: 'Solicitante', activo: true },
  { id: 10, nombre: 'Carolina Ríos', correo: 'carolina.rios@allianz.co', rol: 'solicitante', area: 'MK', cargo: 'Solicitante', activo: true },
  { id: 11, nombre: 'Paula Díaz', correo: 'paula.diaz@allianz.co', rol: 'solicitante', area: 'MK', cargo: 'Solicitante', activo: false },
]

// Cuenta que usa cada botón de «Acceso de demostración» en el inicio de sesión.
export const cuentasDemo = {
  administrador_allianz: 'laura.gomez@allianz.co',
  agencia: 'maria.castro@tbwa.co',
  revisor: 'marta.lopez@allianz.co',
  solicitante: 'carolina.rios@allianz.co',
  desactivada: 'paula.diaz@allianz.co',
}

export const tiposEntregable = [
  { id: 1, nombre: 'Video corporativo', horasEntrega: 120, horasAjuste: 48, maxRondas: 3 },
  { id: 2, nombre: 'Video de campaña', horasEntrega: 120, horasAjuste: 48, maxRondas: 3 },
  { id: 3, nombre: 'Video de formación', horasEntrega: 96, horasAjuste: 48, maxRondas: 3 },
  { id: 4, nombre: 'Pieza para redes', horasEntrega: 48, horasAjuste: 24, maxRondas: 3 },
  { id: 5, nombre: 'Animación', horasEntrega: 96, horasAjuste: 48, maxRondas: 3 },
]

export const tareas = [
  { id: 'CV-102', nombre: 'Jornada de bienestar', tipo: 'Video corporativo', area: 'CV', prioridad: 'alta', estado: 'en_proceso', responsable: 4, fechaLimite: '2026-11-05', sla: 'por_vencer', ronda: 1 },
  { id: 'MK-204', nombre: 'Campaña seguro de auto', tipo: 'Pieza para redes', area: 'MK', prioridad: 'media', estado: 'en_revision', responsable: 4, fechaLimite: '2026-11-06', sla: 'en_tiempo', ronda: 2 },
  { id: 'TH-301', nombre: 'Bienvenida al equipo', tipo: 'Animación', area: 'TH', prioridad: 'baja', estado: 'por_aceptar', responsable: 4, fechaLimite: '2026-11-10', sla: 'en_tiempo', ronda: 0 },
  { id: 'MK-205', nombre: 'Lanzamiento vida y salud', tipo: 'Video de campaña', area: 'MK', prioridad: 'alta', estado: 'correccion', responsable: 3, fechaLimite: '2026-11-02', sla: 'vencida', ronda: 2 },
  { id: 'MK-207', nombre: 'Campaña de seguridad vial', tipo: 'Video de campaña', area: 'MK', prioridad: 'media', estado: 'en_revision', responsable: 3, fechaLimite: '2026-11-07', sla: 'vence_manana', ronda: 3 },
  { id: 'MK-206', nombre: 'Cierre de campaña digital', tipo: 'Pieza para redes', area: 'MK', prioridad: 'baja', estado: 'finalizado', responsable: 3, fechaLimite: '2026-11-03', sla: 'entregada', ronda: 1 },
  { id: 'TH-302', nombre: 'Seguridad en el trabajo', tipo: 'Video de formación', area: 'TH', prioridad: 'alta', estado: 'en_revision', responsable: 5, fechaLimite: '2026-11-04', sla: 'por_vencer', ronda: 1 },
  { id: 'TH-303', nombre: 'Beneficios para tu equipo', tipo: 'Animación', area: 'TH', prioridad: 'media', estado: 'en_proceso', responsable: 5, fechaLimite: '2026-11-02', sla: 'vencida', ronda: 1 },
]

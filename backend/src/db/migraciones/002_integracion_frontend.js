// Migración 002: lo que necesita el frontend para dejar los datos de prueba. Solo agrega.

const up = async (client) => {
  // Estado «inicio»: la agencia aceptó la tarea pero aún no inicia la producción
  await client.query(`ALTER TYPE estado_tarea ADD VALUE IF NOT EXISTS 'inicio' AFTER 'pendiente_aceptacion'`);

  // Administrador de Allianz que creó la tarea (responsable del lado de Allianz)
  await client.query('ALTER TABLE tarea ADD COLUMN IF NOT EXISTS creado_por uuid REFERENCES usuario(id)');
  await client.query(`
    UPDATE tarea t SET creado_por = e.actor_id
    FROM (
      SELECT DISTINCT ON (tarea_id) tarea_id, actor_id
      FROM evento_tarea WHERE tipo = 'TAREA_CREADA'
      ORDER BY tarea_id, created_at
    ) e
    WHERE t.creado_por IS NULL AND e.tarea_id = t.id`);

  // Fecha de aceptación de las tareas ya aceptadas
  await client.query(`
    UPDATE tarea t SET fecha_aceptacion = e.created_at
    FROM (
      SELECT DISTINCT ON (tarea_id) tarea_id, created_at
      FROM evento_tarea WHERE tipo = 'TAREA_ACEPTADA'
      ORDER BY tarea_id, created_at DESC
    ) e
    WHERE t.fecha_aceptacion IS NULL AND e.tarea_id = t.id`);

  // Tipo de aviso (tarea, entrega, revision, ajuste, comentario, prioridad, sla, finalizada, cancelada)
  await client.query('ALTER TABLE notificacion ADD COLUMN IF NOT EXISTS tipo text');
};

module.exports = { up };

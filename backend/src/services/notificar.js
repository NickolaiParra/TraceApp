// Crea avisos para los usuarios activos que correspondan, sin incluir a quien hizo la acción.
// destino: { roles: ['ADM'], usuarios: [uuid], areaDeTarea: true }
// areaDeTarea agrega a los solicitantes (SOL) del área de la tarea.
const db = require('../config/db');

const notificar = async ({ tareaId, destino, tipo, titulo, mensaje, autorId }) => {
  const { roles = [], usuarios = [], areaDeTarea = false } = destino;
  const tarea = await db.query('SELECT codigo, area_id FROM tarea WHERE id = $1', [tareaId]);
  const codigo = tarea.rows[0]?.codigo;
  const tituloFinal = codigo ? `${titulo} · ${codigo}` : titulo;

  await db.query(
    `INSERT INTO notificacion (usuario_id, tarea_id, tipo, titulo, mensaje)
     SELECT u.id, $1, $2, $3, $4
     FROM usuario u
     WHERE u.activo
       AND u.id IS DISTINCT FROM $5
       AND (u.rol::text = ANY($6::text[])
            OR u.id = ANY($7::uuid[])
            OR ($8 AND u.rol = 'SOL' AND u.area_id = $9))`,
    [tareaId, tipo, tituloFinal, mensaje, autorId || null, roles, usuarios.filter(Boolean),
      areaDeTarea, tarea.rows[0]?.area_id || null]
  );
};

// Una falla al notificar no debe tumbar la acción principal
const notificarSinFallar = (datos) => notificar(datos).catch((e) => console.error('Notificación:', e.message));

module.exports = { notificar: notificarSinFallar };

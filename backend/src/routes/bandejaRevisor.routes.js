const express = require('express');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken, permitirRoles('REV'));

// 55. GET /api/v1/revisiones?tarea_id=… (REV) · envíos que Allianz le hizo al Jefe de área,
// con la versión enviada, las indicaciones y su respuesta (si ya respondió)
router.get('/', async (req, res) => {
  try {
    const valores = [req.user.id];
    let filtroTarea = '';
    if (req.query.tarea_id) {
      valores.push(req.query.tarea_id);
      filtroTarea = `AND e.tarea_id = $${valores.length}`;
    }

    const { rows } = await db.query(
      `SELECT e.id AS envio_id, e.tarea_id, e.created_at AS enviada_at, e.actor_id AS enviada_por,
              e.detalle->>'indicaciones' AS indicaciones,
              COALESCE(NULLIF(e.detalle->>'archivo_id', '')::uuid, ult.id) AS archivo_id,
              COALESCE((e.detalle->>'version')::int, ult.version) AS version,
              COALESCE((e.detalle->>'ronda')::int, 1) AS ronda,
              r.id AS revision_id, r.decision, r.nota, r.created_at AS respondida_at
       FROM evento_tarea e
       -- Envíos anteriores a este formato no guardaban el archivo: se toma la última entrega previa
       LEFT JOIN LATERAL (
         SELECT a.id, a.version FROM archivo a
         WHERE a.tarea_id = e.tarea_id AND a.tipo = 'entregable' AND a.eliminado_at IS NULL AND a.created_at <= e.created_at
         ORDER BY a.version DESC LIMIT 1
       ) ult ON true
       LEFT JOIN revision r
         ON r.archivo_id = COALESCE(NULLIF(e.detalle->>'archivo_id', '')::uuid, ult.id) AND r.revisor_id = $1
       WHERE e.tipo = 'REVISORES_ASIGNADOS'
         AND e.detalle->'revisor_ids' ? $1::text
         ${filtroTarea}
       ORDER BY e.created_at DESC`,
      valores
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;

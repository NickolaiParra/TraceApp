const express = require('express');
const db = require('../config/db');
const { verificarToken } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken);

// 38. GET /api/v1/notificaciones (Todos)
router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT n.*, t.codigo AS tarea_codigo
       FROM notificacion n
       LEFT JOIN tarea t ON t.id = n.tarea_id
       WHERE n.usuario_id = $1
       ORDER BY n.created_at DESC
       LIMIT 100`,
      [req.user.id]
    );

    const no_leidas = rows.filter((n) => !n.leida).length;
    res.json({ ok: true, no_leidas, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 53. PATCH /api/v1/notificaciones/leer-todas (Todos) · marca como leídas todas las del usuario
router.patch('/leer-todas', async (req, res) => {
  try {
    const { rowCount } = await db.query(
      'UPDATE notificacion SET leida = true WHERE usuario_id = $1 AND leida = false',
      [req.user.id]
    );
    res.json({ ok: true, marcadas: rowCount });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 39. PATCH /api/v1/notificaciones/:id/leer (Todos)
router.patch('/:id/leer', async (req, res) => {
  try {
    const { rows } = await db.query(
      `UPDATE notificacion
       SET leida = true
       WHERE id = $1 AND usuario_id = $2
       RETURNING *`,
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Notificación no encontrada' });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
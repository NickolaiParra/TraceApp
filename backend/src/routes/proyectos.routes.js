const express = require('express');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken);

// 9. GET /api/v1/proyectos (ADM, AGE, SOL)
router.get('/', permitirRoles('ADM', 'AGE', 'SOL'), async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT p.*,
              COUNT(t.id)::int AS total_tareas,
              COUNT(t.id) FILTER (WHERE t.estado = 'finalizada')::int AS tareas_finalizadas
       FROM proyecto p
       LEFT JOIN tarea t ON t.proyecto_id = p.id
       GROUP BY p.id
       ORDER BY
         CASE p.prioridad::text
           WHEN 'alta' THEN 1
           WHEN 'media' THEN 2
           ELSE 3
         END,
         p.nombre ASC`
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 10. GET /api/v1/proyectos/:id (ADM)
router.get('/:id', permitirRoles('ADM'), async (req, res) => {
  try {
    const proyRes = await db.query('SELECT * FROM proyecto WHERE id = $1', [req.params.id]);
    if (proyRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Proyecto no encontrado' });
    }

    const tareasRes = await db.query(
      `SELECT id, nombre, estado, prioridad, fecha_ingreso, fecha_estimada
       FROM tarea
       WHERE proyecto_id = $1
       ORDER BY fecha_ingreso DESC`,
      [req.params.id]
    );

    const total = tareasRes.rows.length;
    const finalizadas = tareasRes.rows.filter((t) => t.estado === 'finalizada').length;
    const porcentaje_avance = total > 0 ? Math.round((finalizadas / total) * 100) : 0;

    res.json({
      ok: true,
      data: {
        ...proyRes.rows[0],
        porcentaje_avance,
        tareas: tareasRes.rows
      }
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 11. POST /api/v1/proyectos (ADM)
router.post('/', permitirRoles('ADM'), async (req, res) => {
  try {
    const { nombre, objetivo, prioridad } = req.body;
    if (!nombre || !objetivo || !prioridad) {
      return res.status(400).json({
        ok: false,
        error: 'nombre, objetivo y prioridad son obligatorios'
      });
    }

    const { rows } = await db.query(
      `INSERT INTO proyecto (nombre, objetivo, prioridad)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [nombre, objetivo, prioridad]
    );

    res.status(201).json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 12. PATCH /api/v1/proyectos/:id (ADM)
router.patch('/:id', permitirRoles('ADM'), async (req, res) => {
  try {
    const { nombre, objetivo, prioridad } = req.body;
    const { rows } = await db.query(
      `UPDATE proyecto
       SET nombre    = COALESCE($1, nombre),
           objetivo  = COALESCE($2, objetivo),
           prioridad = COALESCE($3, prioridad)
       WHERE id = $4
       RETURNING *`,
      [nombre ?? null, objetivo ?? null, prioridad ?? null, req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Proyecto no encontrado' });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
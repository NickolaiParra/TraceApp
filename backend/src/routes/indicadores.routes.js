const express = require('express');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken);

// 35. GET /api/v1/indicadores/volumen (ADM, AGE, SOL)
router.get('/volumen', permitirRoles('ADM', 'AGE', 'SOL'), async (req, res) => {
  try {
    const [porEstado, porPrioridad, porSemana] = await Promise.all([
      db.query('SELECT estado, COUNT(*)::int AS total FROM tarea GROUP BY estado'),
      db.query('SELECT prioridad, COUNT(*)::int AS total FROM tarea GROUP BY prioridad'),
      db.query(`
        SELECT DATE_TRUNC('week', fecha_cierre) AS semana, COUNT(*)::int AS completadas
        FROM tarea
        WHERE estado = 'finalizada' AND fecha_cierre IS NOT NULL
        GROUP BY semana
        ORDER BY semana DESC
        LIMIT 12
      `)
    ]);

    res.json({
      ok: true,
      data: {
        por_estado: porEstado.rows,
        por_prioridad: porPrioridad.rows,
        completadas_por_semana: porSemana.rows
      }
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 36. GET /api/v1/indicadores/tiempos (ADM, AGE)
router.get('/tiempos', permitirRoles('ADM', 'AGE'), async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT
        COUNT(*)::int AS total_finalizadas,
        ROUND(AVG(
          GREATEST(0, EXTRACT(EPOCH FROM (fecha_cierre - fecha_ingreso)) - COALESCE(segundos_pausados, 0)) / 3600.0
        )::numeric, 2) AS promedio_horas_entrega,
        ROUND(
          100.0 * COUNT(*) FILTER (
            WHERE (GREATEST(0, EXTRACT(EPOCH FROM (fecha_cierre - fecha_ingreso)) - COALESCE(segundos_pausados, 0)) / 3600.0)
                  <= COALESCE((ans_snapshot->>'ans_entrega_h')::numeric, 999999)
          ) / NULLIF(COUNT(*), 0),
          2
        ) AS porcentaje_cumplimiento_ans
      FROM tarea
      WHERE estado = 'finalizada' AND fecha_cierre IS NOT NULL
    `);

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 37. GET /api/v1/indicadores/rondas (ADM, AGE, SOL)
router.get('/rondas', permitirRoles('ADM', 'AGE', 'SOL'), async (req, res) => {
  try {
    const [resumen, porCausa] = await Promise.all([
      db.query(`
        WITH conteo AS (
          SELECT t.id, COUNT(r.id)::int AS rondas
          FROM tarea t
          LEFT JOIN ronda_ajuste r ON r.tarea_id = t.id
          WHERE t.estado = 'finalizada'
          GROUP BY t.id
        )
        SELECT
          COALESCE(ROUND(AVG(rondas)::numeric, 2), 0) AS promedio_rondas_por_tarea,
          COALESCE(ROUND(100.0 * COUNT(*) FILTER (WHERE rondas = 0) / NULLIF(COUNT(*), 0), 2), 0) AS porcentaje_primera_entrega
        FROM conteo
      `),
      db.query(`
        SELECT causa, COUNT(*)::int AS total
        FROM ronda_ajuste
        GROUP BY causa
        ORDER BY total DESC
      `)
    ]);

    res.json({
      ok: true,
      data: {
        ...resumen.rows[0],
        distribucion_por_causa: porCausa.rows
      }
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
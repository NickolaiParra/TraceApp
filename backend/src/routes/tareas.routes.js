const express = require('express');
const db = require('../config/db');
const {
  verificarToken,
  permitirRoles,
  enmascararNombre
} = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken);

// Helper para formatear DTO respetando RNF-01
const mapearTareaDTO = (row, rolActual) => ({
  ...row,
  solicitante_nombre: enmascararNombre(row.solicitante_nombre, row.solicitante_rol, rolActual),
  responsable_nombre: enmascararNombre(row.responsable_nombre, row.responsable_rol, rolActual)
});

// 13. GET /api/v1/tareas (Todos - filtrado + paginación por cursor)
router.get('/', async (req, res) => {
  try {
    const { estado, prioridad, responsable_id, anio, q, cursor, limit = 20 } = req.query;
    const filtros = [];
    const valores = [];

    if (estado) {
      valores.push(estado);
      filtros.push(`t.estado = $${valores.length}`);
    }
    if (prioridad) {
      valores.push(prioridad);
      filtros.push(`t.prioridad = $${valores.length}`);
    }
    if (responsable_id) {
      valores.push(responsable_id);
      filtros.push(`t.responsable_id = $${valores.length}`);
    }
    if (anio) {
      valores.push(Number(anio));
      filtros.push(`EXTRACT(YEAR FROM t.fecha_ingreso) = $${valores.length}`);
    }
    if (q) {
      valores.push(`%${q}%`);
      filtros.push(`t.nombre ILIKE $${valores.length}`);
    }
    if (cursor) {
      valores.push(cursor);
      filtros.push(`t.fecha_ingreso < $${valores.length}`);
    }

    // Filtrado automático por rol
    if (req.user.rol === 'SOL') {
      valores.push(req.user.id);
      filtros.push(`t.solicitante_id = $${valores.length}`);
    } else if (req.user.rol === 'AGE') {
      valores.push(req.user.id);
      filtros.push(`t.responsable_id = $${valores.length}`);
    }

    const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
    const lim = Math.min(Number(limit) || 20, 100);
    valores.push(lim);

    const { rows } = await db.query(
      `SELECT t.*,
              te.nombre AS tipo_nombre,
              p.nombre  AS proyecto_nombre,
              us.nombre AS solicitante_nombre, us.rol AS solicitante_rol,
              ur.nombre AS responsable_nombre, ur.rol AS responsable_rol
       FROM tarea t
       JOIN tipo_entregable te ON te.id = t.tipo_id
       LEFT JOIN proyecto p    ON p.id = t.proyecto_id
       JOIN usuario us         ON us.id = t.solicitante_id
       JOIN usuario ur         ON ur.id = t.responsable_id
       ${where}
       ORDER BY
         CASE t.prioridad::text WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
         t.fecha_ingreso DESC
       LIMIT $${valores.length}`,
      valores
    );

    const data = rows.map((r) => mapearTareaDTO(r, req.user.rol));
    const next_cursor = rows.length === lim ? rows[rows.length - 1].fecha_ingreso : null;

    res.json({ ok: true, data, next_cursor });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 14. POST /api/v1/tareas (ADM)
router.post('/', permitirRoles('ADM'), async (req, res) => {
  try {
    const {
      nombre,
      tipo_id,
      proyecto_id = null,
      solicitante_id,
      responsable_id,
      prioridad,
      estado = 'pendiente_aceptacion',
      brief = {},
      fecha_estimada
    } = req.body;

    if (!nombre || !tipo_id || !solicitante_id || !responsable_id || !prioridad || !fecha_estimada) {
      return res.status(400).json({ ok: false, error: 'Faltan campos obligatorios de la tarea' });
    }

    const tipoRes = await db.query(
      'SELECT ans_entrega_h, ans_ajuste_h, max_rondas FROM tipo_entregable WHERE id = $1',
      [tipo_id]
    );
    if (tipoRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'tipo_id no existe' });
    }

    const { rows } = await db.query(
      `INSERT INTO tarea (
         nombre, tipo_id, proyecto_id, solicitante_id, responsable_id,
         prioridad, estado, brief, ans_snapshot, sla_pausado,
         segundos_pausados, fecha_ingreso, fecha_estimada
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, 0, NOW(), $10)
       RETURNING *`,
      [
        nombre, tipo_id, proyecto_id, solicitante_id, responsable_id,
        prioridad, estado, JSON.stringify(brief), JSON.stringify(tipoRes.rows[0]), fecha_estimada
      ]
    );

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'TAREA_CREADA', $3)`,
      [rows[0].id, req.user.id, JSON.stringify({ prioridad, estado })]
    );

    res.status(201).json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 15. GET /api/v1/tareas/:id (Todos - DTO adaptado por rol)
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT t.*,
              te.nombre AS tipo_nombre,
              p.nombre  AS proyecto_nombre,
              us.nombre AS solicitante_nombre, us.rol AS solicitante_rol,
              ur.nombre AS responsable_nombre, ur.rol AS responsable_rol
       FROM tarea t
       JOIN tipo_entregable te ON te.id = t.tipo_id
       LEFT JOIN proyecto p    ON p.id = t.proyecto_id
       JOIN usuario us         ON us.id = t.solicitante_id
       JOIN usuario ur         ON ur.id = t.responsable_id
       WHERE t.id = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const [archivosRes, rondasRes] = await Promise.all([
      db.query('SELECT * FROM archivo WHERE tarea_id = $1 ORDER BY created_at DESC', [req.params.id]),
      db.query('SELECT * FROM ronda_ajuste WHERE tarea_id = $1 ORDER BY numero ASC', [req.params.id])
    ]);

    const tarea = mapearTareaDTO(rows[0], req.user.rol);
    res.json({
      ok: true,
      data: {
        ...tarea,
        archivos: archivosRes.rows,
        rondas_ajuste: rondasRes.rows
      }
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 16. PATCH /api/v1/tareas/:id/prioridad (ADM)
router.patch('/:id/prioridad', permitirRoles('ADM'), async (req, res) => {
  try {
    const { prioridad, motivo } = req.body;
    if (!prioridad || !motivo) {
      return res.status(400).json({ ok: false, error: 'prioridad y motivo son obligatorios' });
    }

    const { rows } = await db.query(
      'UPDATE tarea SET prioridad = $1 WHERE id = $2 RETURNING *',
      [prioridad, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'CAMBIO_PRIORIDAD', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ prioridad, motivo })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 17. POST /api/v1/tareas/:id/aceptar (AGE)
router.post('/:id/aceptar', permitirRoles('AGE'), async (req, res) => {
  try {
    const { rows } = await db.query(
      `UPDATE tarea
       SET estado = 'en_proceso',
           sla_pausado = false
       WHERE id = $1
       RETURNING *`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'TAREA_ACEPTADA', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ inicio_sla: new Date().toISOString() })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 18. POST /api/v1/tareas/:id/rechazar (AGE)
router.post('/:id/rechazar', permitirRoles('AGE'), async (req, res) => {
  try {
    const { causa, motivo } = req.body;
    const justificacion = motivo || causa;
    if (!justificacion) {
      return res.status(400).json({ ok: false, error: 'Se requiere motivo o causa del rechazo' });
    }

    const { rows } = await db.query(
      `UPDATE tarea
       SET estado = 'rechazada',
           sla_pausado = true
       WHERE id = $1
       RETURNING *`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'TAREA_RECHAZADA', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ causa: justificacion })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 19. POST /api/v1/tareas/:id/reenviar (ADM)
router.post('/:id/reenviar', permitirRoles('ADM'), async (req, res) => {
  try {
    const { brief, comentario = '' } = req.body;
    const { rows } = await db.query(
      `UPDATE tarea
       SET brief  = COALESCE($1, brief),
           estado = 'pendiente_aceptacion'
       WHERE id = $2
       RETURNING *`,
      [brief ? JSON.stringify(brief) : null, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'TAREA_REENVIADA', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ comentario })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 20. POST /api/v1/tareas/:id/estado (AGE)
router.post('/:id/estado', permitirRoles('AGE'), async (req, res) => {
  try {
    const { estado } = req.body;
    if (!['en_proceso', 'en_revision'].includes(estado)) {
      return res.status(400).json({
        ok: false,
        error: 'Solo se permite transicionar a en_proceso o en_revision'
      });
    }

    const { rows } = await db.query(
      'UPDATE tarea SET estado = $1 WHERE id = $2 RETURNING *',
      [estado, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'CAMBIO_ESTADO', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ nuevo_estado: estado })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 21. POST /api/v1/tareas/:id/sla/pausar (AGE)
router.post('/:id/sla/pausar', permitirRoles('AGE'), async (req, res) => {
  try {
    const { motivo } = req.body;
    if (!motivo) {
      return res.status(400).json({ ok: false, error: 'El motivo de pausa es obligatorio' });
    }

    const { rows } = await db.query(
      'UPDATE tarea SET sla_pausado = true WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'SLA_PAUSADO', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ motivo, pausado_en: new Date().toISOString() })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 22. POST /api/v1/tareas/:id/sla/reanudar (AGE)
router.post('/:id/sla/reanudar', permitirRoles('AGE'), async (req, res) => {
  try {
    // Calcula cuántos segundos estuvo pausada desde el último evento SLA_PAUSADO
    const ultimaPausa = await db.query(
      `SELECT created_at
       FROM evento_tarea
       WHERE tarea_id = $1 AND tipo = 'SLA_PAUSADO'
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.params.id]
    );

    let segundosSumados = 0;
    if (ultimaPausa.rows.length > 0) {
      segundosSumados = Math.max(
        0,
        Math.floor((Date.now() - new Date(ultimaPausa.rows[0].created_at).getTime()) / 1000)
      );
    }

    const { rows } = await db.query(
      `UPDATE tarea
       SET sla_pausado = false,
           segundos_pausados = COALESCE(segundos_pausados, 0) + $1
       WHERE id = $2
       RETURNING *`,
      [segundosSumados, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'SLA_REANUDADO', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ segundos_sumados: segundosSumados })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 23. POST /api/v1/tareas/:id/cancelar (ADM)
router.post('/:id/cancelar', permitirRoles('ADM'), async (req, res) => {
  try {
    const { motivo } = req.body;
    if (!motivo) {
      return res.status(400).json({ ok: false, error: 'El motivo de cancelación es obligatorio' });
    }

    const { rows } = await db.query(
      `UPDATE tarea
       SET estado = 'cancelada',
           sla_pausado = true,
           fecha_cierre = NOW()
       WHERE id = $1
       RETURNING *`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'TAREA_CANCELADA', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ motivo })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 24. POST /api/v1/tareas/:id/comentarios (ADM, AGE, SOL)
router.post('/:id/comentarios', permitirRoles('ADM', 'AGE', 'SOL'), async (req, res) => {
  try {
    const { mensaje, adjuntos = [] } = req.body;
    if (!mensaje) {
      return res.status(400).json({ ok: false, error: 'El campo mensaje es obligatorio' });
    }

    const { rows } = await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'COMENTARIO', $3)
       RETURNING *`,
      [req.params.id, req.user.id, JSON.stringify({ mensaje, adjuntos })]
    );

    res.status(201).json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 25. GET /api/v1/tareas/:id/historial (ADM, AGE filtrado)
router.get('/:id/historial', permitirRoles('ADM', 'AGE'), async (req, res) => {
  try {
    const tareaRes = await db.query(
      'SELECT id, ans_snapshot, fecha_ingreso, fecha_cierre, segundos_pausados FROM tarea WHERE id = $1',
      [req.params.id]
    );
    if (tareaRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const [eventosRes, rondasRes] = await Promise.all([
      db.query(
        `SELECT e.*, u.nombre AS actor_nombre, u.rol AS actor_rol
         FROM evento_tarea e
         JOIN usuario u ON u.id = e.actor_id
         WHERE e.tarea_id = $1
         ORDER BY e.created_at ASC`,
        [req.params.id]
      ),
      db.query(
        'SELECT * FROM ronda_ajuste WHERE tarea_id = $1 ORDER BY numero ASC',
        [req.params.id]
      )
    ]);

    const eventos = eventosRes.rows.map((e) => ({
      ...e,
      actor_nombre: enmascararNombre(e.actor_nombre, e.actor_rol, req.user.rol)
    }));

    const tarea = tareaRes.rows[0];
    const fin = tarea.fecha_cierre ? new Date(tarea.fecha_cierre).getTime() : Date.now();
    const segundosTotales = Math.max(0, Math.floor((fin - new Date(tarea.fecha_ingreso).getTime()) / 1000));
    const horasReales = Number(((segundosTotales - (tarea.segundos_pausados || 0)) / 3600).toFixed(2));

    res.json({
      ok: true,
      data: {
        eventos,
        rondas_ajuste: rondasRes.rows,
        consumo_sla: {
          horas_reales: horasReales,
          ans_snapshot: tarea.ans_snapshot
        }
      }
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
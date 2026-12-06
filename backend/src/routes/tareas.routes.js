const express = require('express');
const db = require('../config/db');
const {
  verificarToken,
  permitirRoles,
  enmascararNombre
} = require('../middleware/auth.middleware');
const { notificar } = require('../services/notificar');

const router = express.Router();
router.use(verificarToken);

// Helper para formatear DTO respetando RNF-01. El borrador de ajustes solo lo ve Allianz (ADM).
const mapearTareaDTO = (row, rolActual) => {
  const { borrador_ajustes, borrador_guardado_at, ...resto } = row;
  return {
    ...resto,
    ...(rolActual === 'ADM' ? { borrador_ajustes, borrador_guardado_at } : {}),
    solicitante_nombre: enmascararNombre(row.solicitante_nombre, row.solicitante_rol, rolActual),
    responsable_nombre: enmascararNombre(row.responsable_nombre, row.responsable_rol, rolActual)
  };
};

// Tipos de evento que no ven la agencia ni el solicitante
const EVENTOS_PRIVADOS = ['NOTA_INTERNA', 'REVISORES_ASIGNADOS'];

const tareaExiste = async (id) => {
  const { rows } = await db.query('SELECT id, nombre, responsable_id FROM tarea WHERE id = $1', [id]);
  return rows[0] || null;
};

// 13. GET /api/v1/tareas (Todos - filtrado + paginación por cursor)
router.get('/', async (req, res) => {
  try {
    const { estado, prioridad, responsable_id, area_id, anio, q, cursor, limit = 20 } = req.query;
    const filtros = [];
    const valores = [];

    if (area_id) {
      valores.push(area_id);
      filtros.push(`t.area_id = $${valores.length}`);
    }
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
      filtros.push(`(t.nombre ILIKE $${valores.length} OR t.codigo ILIKE $${valores.length})`);
    }
    if (cursor) {
      valores.push(cursor);
      filtros.push(`t.fecha_ingreso < $${valores.length}`);
    }

    // Filtrado automático por rol: el solicitante ve las tareas de su área (y las que pidió)
    if (req.user.rol === 'SOL') {
      valores.push(req.user.id);
      const idx = valores.length;
      valores.push(req.user.area_id);
      filtros.push(`(t.solicitante_id = $${idx} OR t.area_id = $${valores.length})`);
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
              ar.nombre AS area_nombre, ar.prefijo AS area_prefijo,
              us.nombre AS solicitante_nombre, us.rol AS solicitante_rol,
              ur.nombre AS responsable_nombre, ur.rol AS responsable_rol,
              (SELECT COUNT(*)::int FROM ronda_ajuste ra WHERE ra.tarea_id = t.id) AS total_rondas,
              (SELECT MAX(a.created_at) FROM archivo a
                WHERE a.tarea_id = t.id AND a.tipo = 'entregable' AND a.eliminado_at IS NULL) AS ultima_entrega_at
       FROM tarea t
       JOIN tipo_entregable te ON te.id = t.tipo_id
       LEFT JOIN proyecto p    ON p.id = t.proyecto_id
       LEFT JOIN area ar       ON ar.id = t.area_id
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
      responsable_id,
      prioridad,
      estado = 'pendiente_aceptacion',
      brief = {},
      fecha_estimada
    } = req.body;

    const solicitante_id = req.body.solicitante_id || req.user.id;
    if (!nombre || !tipo_id || !responsable_id || !prioridad || !fecha_estimada) {
      return res.status(400).json({ ok: false, error: 'Faltan campos obligatorios de la tarea' });
    }

    const tipoRes = await db.query(
      'SELECT ans_entrega_h, ans_ajuste_h, max_rondas, activo FROM tipo_entregable WHERE id = $1',
      [tipo_id]
    );
    if (tipoRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'tipo_id no existe' });
    }
    if (!tipoRes.rows[0].activo) {
      return res.status(409).json({ ok: false, error: 'El tipo de entregable está desactivado' });
    }
    const { activo: _activo, ...ansSnapshot } = tipoRes.rows[0];

    // El área define el prefijo del código (MK-101). Si no llega, se toma la del solicitante.
    const areaRes = await db.query(
      `SELECT a.id, a.prefijo, a.activo FROM area a
       WHERE a.id = COALESCE($1::uuid, (SELECT area_id FROM usuario WHERE id = $2))`,
      [req.body.area_id ?? null, solicitante_id]
    );
    if (areaRes.rows.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'area_id es obligatorio (o el solicitante debe tener un área asignada)'
      });
    }
    if (!areaRes.rows[0].activo) {
      return res.status(409).json({ ok: false, error: 'El área está desactivada' });
    }
    const area = areaRes.rows[0];

    const tarea = await db.transaccion(async (client) => {
      // Bloqueo por área para que dos tareas simultáneas no reciban el mismo consecutivo
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`codigo-tarea-${area.id}`]);
      const consecutivo = await client.query(
        `SELECT COALESCE(MAX(split_part(codigo, '-', 2)::int), 100) + 1 AS siguiente
         FROM tarea WHERE area_id = $1 AND codigo ~ '^[A-Z]{2,3}-[0-9]+$'`,
        [area.id]
      );
      const codigo = `${area.prefijo}-${consecutivo.rows[0].siguiente}`;

      const { rows } = await client.query(
        `INSERT INTO tarea (
           nombre, tipo_id, proyecto_id, solicitante_id, responsable_id,
           prioridad, estado, brief, ans_snapshot, sla_pausado,
           segundos_pausados, fecha_ingreso, fecha_estimada, area_id, codigo, creado_por
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, 0, NOW(), $10, $11, $12, $13)
         RETURNING *`,
        [
          nombre, tipo_id, proyecto_id, solicitante_id, responsable_id,
          prioridad, estado, JSON.stringify(brief), JSON.stringify(ansSnapshot), fecha_estimada,
          area.id, codigo, req.user.id
        ]
      );

      await client.query(
        `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
         VALUES ($1, $2, 'TAREA_CREADA', $3)`,
        [rows[0].id, req.user.id, JSON.stringify({ prioridad, estado, codigo })]
      );
      return rows[0];
    });

    notificar({
      tareaId: tarea.id, destino: { usuarios: [responsable_id] }, tipo: 'tarea', autorId: req.user.id,
      titulo: 'Nueva tarea por aceptar',
      mensaje: `Allianz creó «${nombre}». Acéptala o recházala para iniciar el SLA.`
    });

    res.status(201).json({ ok: true, data: tarea });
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
              ar.nombre AS area_nombre, ar.prefijo AS area_prefijo,
              us.nombre AS solicitante_nombre, us.rol AS solicitante_rol,
              ur.nombre AS responsable_nombre, ur.rol AS responsable_rol
       FROM tarea t
       JOIN tipo_entregable te ON te.id = t.tipo_id
       LEFT JOIN proyecto p    ON p.id = t.proyecto_id
       LEFT JOIN area ar       ON ar.id = t.area_id
       JOIN usuario us         ON us.id = t.solicitante_id
       JOIN usuario ur         ON ur.id = t.responsable_id
       WHERE t.id = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const [archivosRes, rondasRes] = await Promise.all([
      db.query(
        'SELECT * FROM archivo WHERE tarea_id = $1 AND eliminado_at IS NULL ORDER BY created_at DESC',
        [req.params.id]
      ),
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
    notificar({
      tareaId: req.params.id, destino: { usuarios: [rows[0].responsable_id] }, tipo: 'prioridad', autorId: req.user.id,
      titulo: 'Prioridad actualizada', mensaje: `«${rows[0].nombre}» pasó a prioridad ${prioridad}: ${motivo}`
    });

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
       SET estado = 'inicio',
           sla_pausado = false,
           fecha_aceptacion = NOW()
       WHERE id = $1 AND estado = 'pendiente_aceptacion'
       RETURNING *`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(409).json({ ok: false, error: 'La tarea no existe o ya no está por aceptar' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'TAREA_ACEPTADA', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ inicio_sla: new Date().toISOString() })]
    );
    notificar({
      tareaId: req.params.id, destino: { roles: ['ADM'] }, tipo: 'tarea', autorId: req.user.id,
      titulo: 'Tarea aceptada', mensaje: `${req.user.nombre} aceptó «${rows[0].nombre}». Comienza el SLA.`
    });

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
    notificar({
      tareaId: req.params.id, destino: { roles: ['ADM'] }, tipo: 'cancelada', autorId: req.user.id,
      titulo: 'Tarea rechazada', mensaje: `La agencia rechazó «${rows[0].nombre}»: ${justificacion}`
    });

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

    const desde = estado === 'en_proceso' ? ['inicio', 'en_proceso', 'correccion'] : ['inicio', 'en_proceso', 'correccion', 'en_revision'];
    const { rows } = await db.query(
      'UPDATE tarea SET estado = $1 WHERE id = $2 AND estado::text = ANY($3::text[]) RETURNING *',
      [estado, req.params.id, desde]
    );
    if (rows.length === 0) {
      return res.status(409).json({ ok: false, error: 'La tarea no existe o no admite ese cambio de estado' });
    }

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'CAMBIO_ESTADO', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ nuevo_estado: estado })]
    );
    if (estado === 'en_revision') {
      notificar({
        tareaId: req.params.id, destino: { roles: ['ADM'], areaDeTarea: true }, tipo: 'entrega', autorId: req.user.id,
        titulo: 'Entrega por aprobar', mensaje: `${req.user.nombre} envió una nueva versión de «${rows[0].nombre}».`
      });
    }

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
    notificar({
      tareaId: req.params.id, destino: { roles: ['ADM'] }, tipo: 'sla', autorId: req.user.id,
      titulo: 'SLA en pausa', mensaje: `${req.user.nombre} pausó el SLA: ${motivo}`
    });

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
    notificar({
      tareaId: req.params.id, destino: { usuarios: [rows[0].responsable_id], areaDeTarea: true }, tipo: 'cancelada',
      autorId: req.user.id, titulo: 'Tarea cancelada', mensaje: `«${rows[0].nombre}» fue cancelada: ${motivo}`
    });

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 24. POST /api/v1/tareas/:id/comentarios (ADM, AGE, SOL)
router.post('/:id/comentarios', permitirRoles('ADM', 'AGE', 'SOL'), async (req, res) => {
  try {
    const { mensaje, adjuntos = [] } = req.body;
    const paquete = req.user.rol === 'ADM' && req.body.paquete === true;
    if (!mensaje) {
      return res.status(400).json({ ok: false, error: 'El campo mensaje es obligatorio' });
    }

    const tarea = await tareaExiste(req.params.id);
    if (!tarea) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const { rows } = await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'COMENTARIO', $3)
       RETURNING *`,
      [req.params.id, req.user.id, JSON.stringify({ mensaje, adjuntos, ...(paquete ? { paquete } : {}) })]
    );

    // El paquete de ajustes ya genera su propio aviso
    if (paquete) return res.status(201).json({ ok: true, data: rows[0] });

    // Aviso a la contraparte: si escribe la agencia, a los administradores; si escribe Allianz, al responsable
    const extracto = mensaje.length > 90 ? `${mensaje.slice(0, 90)}…` : mensaje;
    await notificar({
      tareaId: req.params.id,
      destino: req.user.rol === 'AGE' ? { roles: ['ADM'] } : { usuarios: [tarea.responsable_id] },
      tipo: 'comentario', autorId: req.user.id, titulo: 'Comentario nuevo',
      mensaje: req.user.rol === 'AGE' ? `${req.user.nombre}: «${extracto}»` : `Allianz: «${extracto}»`
    });

    res.status(201).json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 47. GET /api/v1/tareas/:id/comentarios (ADM, AGE) · chat de la tarea en orden cronológico
router.get('/:id/comentarios', permitirRoles('ADM', 'AGE'), async (req, res) => {
  try {
    if (!(await tareaExiste(req.params.id))) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const { rows } = await db.query(
      `SELECT e.id, e.actor_id, e.detalle->>'mensaje' AS mensaje, e.detalle->'adjuntos' AS adjuntos,
              COALESCE((e.detalle->>'paquete')::boolean, false) AS paquete,
              e.created_at, u.nombre AS actor_nombre, u.rol AS actor_rol
       FROM evento_tarea e
       JOIN usuario u ON u.id = e.actor_id
       WHERE e.tarea_id = $1 AND e.tipo = 'COMENTARIO'
       ORDER BY e.created_at ASC, e.id ASC`,
      [req.params.id]
    );

    const data = rows.map((c) => ({
      ...c,
      actor_nombre: enmascararNombre(c.actor_nombre, c.actor_rol, req.user.rol)
    }));
    res.json({ ok: true, data });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 48. GET /api/v1/tareas/:id/notas-internas (ADM) · notas entre administradores de Allianz
router.get('/:id/notas-internas', permitirRoles('ADM'), async (req, res) => {
  try {
    if (!(await tareaExiste(req.params.id))) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const { rows } = await db.query(
      `SELECT e.id, e.actor_id, e.detalle->>'texto' AS texto, e.created_at, u.nombre AS actor_nombre
       FROM evento_tarea e
       JOIN usuario u ON u.id = e.actor_id
       WHERE e.tarea_id = $1 AND e.tipo = 'NOTA_INTERNA'
       ORDER BY e.created_at ASC, e.id ASC`,
      [req.params.id]
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 49. POST /api/v1/tareas/:id/notas-internas (ADM) · no las ven la agencia, el revisor ni el solicitante
router.post('/:id/notas-internas', permitirRoles('ADM'), async (req, res) => {
  try {
    const texto = String(req.body.texto ?? '').trim();
    if (!texto) {
      return res.status(400).json({ ok: false, error: 'El texto de la nota es obligatorio' });
    }
    if (!(await tareaExiste(req.params.id))) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const { rows } = await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'NOTA_INTERNA', $3)
       RETURNING id, actor_id, detalle->>'texto' AS texto, created_at`,
      [req.params.id, req.user.id, JSON.stringify({ texto })]
    );
    res.status(201).json({ ok: true, data: { ...rows[0], actor_nombre: req.user.nombre } });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 25. GET /api/v1/tareas/:id/historial (ADM completo; AGE, REV y SOL filtrado)
router.get('/:id/historial', async (req, res) => {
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

    const ocultos = {
      ADM: [],
      AGE: EVENTOS_PRIVADOS,
      REV: ['NOTA_INTERNA', 'COMENTARIO'],
      SOL: [...EVENTOS_PRIVADOS, 'COMENTARIO']
    }[req.user.rol] || EVENTOS_PRIVADOS;
    const visibles = eventosRes.rows.filter((e) => !ocultos.includes(e.tipo));
    const eventos = visibles.map((e) => ({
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
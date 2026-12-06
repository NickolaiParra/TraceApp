const express = require('express');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');
const { notificar } = require('../services/notificar');

const router = express.Router();
router.use(verificarToken);

// 29. POST /api/v1/tareas/:id/asignar-revisores (ADM)
router.post('/:id/asignar-revisores', permitirRoles('ADM'), async (req, res) => {
  try {
    const { revisor_ids, indicaciones = '' } = req.body;
    if (!Array.isArray(revisor_ids) || revisor_ids.length === 0) {
      return res.status(400).json({ ok: false, error: 'Debes enviar un arreglo revisor_ids con al menos un UUID' });
    }

    const tareaRes = await db.query('SELECT id, nombre FROM tarea WHERE id = $1', [req.params.id]);
    if (tareaRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const ultima = await db.query(
      `SELECT id, version FROM archivo
       WHERE tarea_id = $1 AND tipo = 'entregable' AND eliminado_at IS NULL
       ORDER BY version DESC NULLS LAST, created_at DESC LIMIT 1`,
      [req.params.id]
    );
    const archivo = ultima.rows[0] || null;
    const rondaRes = await db.query('SELECT COUNT(*)::int AS n FROM ronda_ajuste WHERE tarea_id = $1', [req.params.id]);

    const evento = await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'REVISORES_ASIGNADOS', $3)
       RETURNING *`,
      [req.params.id, req.user.id, JSON.stringify({
        revisor_ids, indicaciones, archivo_id: archivo?.id ?? null, version: archivo?.version ?? null,
        ronda: Math.max(rondaRes.rows[0].n, 1)
      })]
    );

    await notificar({
      tareaId: req.params.id, destino: { usuarios: revisor_ids }, tipo: 'revision', autorId: req.user.id,
      titulo: 'Entrega para revisar',
      mensaje: `Allianz te envió${archivo ? ` la v${archivo.version} de` : ''} «${tareaRes.rows[0].nombre}».`
    });

    res.status(201).json({ ok: true, mensaje: 'Revisores asignados y notificados', revisor_ids, data: evento.rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 30. GET /api/v1/tareas/:id/revisiones (ADM, REV — AGE recibe 403)
router.get('/:id/revisiones', permitirRoles('ADM', 'REV'), async (req, res) => {
  try {
    let query = `
      SELECT r.*, a.nombre AS archivo_nombre, a.version AS archivo_version,
             u.nombre AS revisor_nombre, u.area AS revisor_area
      FROM revision r
      JOIN archivo a ON a.id = r.archivo_id
      JOIN usuario u ON u.id = r.revisor_id
      WHERE a.tarea_id = $1
    `;
    const valores = [req.params.id];

    if (req.user.rol === 'REV') {
      valores.push(req.user.id);
      query += ` AND r.revisor_id = $${valores.length}`;
    }

    query += ' ORDER BY r.created_at DESC';
    const { rows } = await db.query(query, valores);

    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 31. PUT /api/v1/tareas/:id/revision (REV)
router.put('/:id/revision', permitirRoles('REV'), async (req, res) => {
  try {
    const { decision, nota = '', archivo_id } = req.body;
    if (!decision) {
      return res.status(400).json({ ok: false, error: 'decision (visto_bueno / sugerir_ajustes) es obligatoria' });
    }

    let targetArchivoId = archivo_id;
    if (!targetArchivoId) {
      const ultArchivo = await db.query(
        `SELECT id FROM archivo
         WHERE tarea_id = $1 AND tipo = 'entregable' AND eliminado_at IS NULL
         ORDER BY version DESC NULLS LAST, created_at DESC
         LIMIT 1`,
        [req.params.id]
      );
      if (ultArchivo.rows.length === 0) {
        return res.status(409).json({
          ok: false,
          error: 'No hay un archivo entregable cargado en esta tarea para revisar'
        });
      }
      targetArchivoId = ultArchivo.rows[0].id;
    }

    const existente = await db.query(
      'SELECT id FROM revision WHERE archivo_id = $1 AND revisor_id = $2',
      [targetArchivoId, req.user.id]
    );

    let rows;
    if (existente.rows.length > 0) {
      ({ rows } = await db.query(
        `UPDATE revision
         SET decision = $1, nota = $2
         WHERE id = $3
         RETURNING *`,
        [decision, nota, existente.rows[0].id]
      ));
    } else {
      ({ rows } = await db.query(
        `INSERT INTO revision (archivo_id, revisor_id, decision, nota, seleccionada)
         VALUES ($1, $2, $3, $4, false)
         RETURNING *`,
        [targetArchivoId, req.user.id, decision, nota]
      ));
    }

    const tareaRes = await db.query('SELECT nombre FROM tarea WHERE id = $1', [req.params.id]);
    notificar({
      tareaId: req.params.id, destino: { roles: ['ADM'] }, tipo: 'revision', autorId: req.user.id,
      titulo: 'Revisión del Jefe de área',
      mensaje: `${req.user.nombre} ${decision === 'visto_bueno' ? 'da el visto bueno' : 'sugiere ajustes'} sobre «${tareaRes.rows[0]?.nombre}». Su nota está en Comunicación.`
    });

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 32. POST /api/v1/tareas/:id/ajustes (ADM)
router.post('/:id/ajustes', permitirRoles('ADM'), async (req, res) => {
  try {
    const { causa, revision_ids = [], notas_adicionales = '' } = req.body;
    if (!causa) {
      return res.status(400).json({ ok: false, error: 'causa es obligatoria para abrir una ronda de ajuste' });
    }

    if (Array.isArray(revision_ids) && revision_ids.length > 0) {
      await db.query(
        `UPDATE revision
         SET seleccionada = true
         WHERE id = ANY($1::uuid[])
           AND archivo_id IN (SELECT id FROM archivo WHERE tarea_id = $2)`,
        [revision_ids, req.params.id]
      );
    }

    const notasRes = await db.query(
      `SELECT r.nota
       FROM revision r
       JOIN archivo a ON a.id = r.archivo_id
       WHERE a.tarea_id = $1 AND r.seleccionada = true`,
      [req.params.id]
    );

    const paquete = [
      ...notasRes.rows.map((r) => r.nota).filter(Boolean),
      notas_adicionales
    ].filter(Boolean).join('\n---\n') || 'Ajustes solicitados';

    const numRes = await db.query(
      'SELECT COALESCE(MAX(numero), 0)::int AS max_num FROM ronda_ajuste WHERE tarea_id = $1',
      [req.params.id]
    );
    const siguienteRonda = numRes.rows[0].max_num + 1;

    const rondaRes = await db.query(
      `INSERT INTO ronda_ajuste (tarea_id, numero, causa, paquete)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.params.id, siguienteRonda, causa, paquete]
    );

    await db.query(
      `UPDATE tarea
       SET estado = 'correccion',
           sla_pausado = false,
           borrador_ajustes = NULL,
           borrador_guardado_at = NULL
       WHERE id = $1`,
      [req.params.id]
    );

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'RONDA_AJUSTE_ABIERTA', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ numero: siguienteRonda, causa })]
    );

    const tarea = await db.query('SELECT nombre, responsable_id FROM tarea WHERE id = $1', [req.params.id]);
    notificar({
      tareaId: req.params.id, destino: { usuarios: [tarea.rows[0]?.responsable_id] }, tipo: 'ajuste', autorId: req.user.id,
      titulo: 'Nueva ronda de ajuste',
      mensaje: `Allianz envió el paquete de ajustes de «${tarea.rows[0]?.nombre}». Se abre la ronda de ajuste ${siguienteRonda}.`
    });

    res.status(201).json({ ok: true, data: rondaRes.rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 50. GET /api/v1/tareas/:id/ajustes/borrador (ADM) · paquete guardado sin enviar (o null)
router.get('/:id/ajustes/borrador', permitirRoles('ADM'), async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT borrador_ajustes, borrador_guardado_at FROM tarea WHERE id = $1',
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }
    const { borrador_ajustes, borrador_guardado_at } = rows[0];
    res.json({
      ok: true,
      data: borrador_ajustes ? { ...borrador_ajustes, guardado_at: borrador_guardado_at } : null
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 51. PUT /api/v1/tareas/:id/ajustes/borrador (ADM) · guarda el paquete sin enviarlo ni cambiar el estado
router.put('/:id/ajustes/borrador', permitirRoles('ADM'), async (req, res) => {
  try {
    const { causa = null, mensaje = '', revision_ids = [], adjuntos = [] } = req.body;
    const borrador = { causa, mensaje, revision_ids, adjuntos };

    const { rows } = await db.query(
      `UPDATE tarea
       SET borrador_ajustes = $1, borrador_guardado_at = NOW()
       WHERE id = $2
       RETURNING borrador_ajustes, borrador_guardado_at`,
      [JSON.stringify(borrador), req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }
    res.json({ ok: true, data: { ...rows[0].borrador_ajustes, guardado_at: rows[0].borrador_guardado_at } });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 52. DELETE /api/v1/tareas/:id/ajustes/borrador (ADM) · descarta el borrador
router.delete('/:id/ajustes/borrador', permitirRoles('ADM'), async (req, res) => {
  try {
    const { rowCount } = await db.query(
      'UPDATE tarea SET borrador_ajustes = NULL, borrador_guardado_at = NULL WHERE id = $1',
      [req.params.id]
    );
    if (rowCount === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }
    res.json({ ok: true, mensaje: 'Borrador descartado' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 33. POST /api/v1/tareas/:id/aprobar (ADM)
router.post('/:id/aprobar', permitirRoles('ADM'), async (req, res) => {
  try {
    const tareaRes = await db.query('SELECT * FROM tarea WHERE id = $1', [req.params.id]);
    if (tareaRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const tarea = tareaRes.rows[0];

    if (String(tarea.prioridad).toLowerCase() === 'alta') {
      const vbRes = await db.query(
        `SELECT COUNT(*)::int AS total
         FROM revision r
         JOIN archivo a ON a.id = r.archivo_id
         WHERE a.tarea_id = $1 AND r.decision = 'visto_bueno'`,
        [req.params.id]
      );
      if (vbRes.rows[0].total === 0) {
        return res.status(409).json({
          ok: false,
          error: 'Las tareas de prioridad alta requieren al menos un visto_bueno antes de aprobarse'
        });
      }
    }

    const { rows } = await db.query(
      `UPDATE tarea
       SET estado = 'finalizada',
           sla_pausado = true,
           fecha_cierre = NOW()
       WHERE id = $1
       RETURNING *`,
      [req.params.id]
    );

    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'TAREA_APROBADA', $3)`,
      [req.params.id, req.user.id, JSON.stringify({
        aprobada_en: new Date().toISOString(), comentario: String(req.body.comentario ?? '').trim()
      })]
    );
    notificar({
      tareaId: req.params.id, destino: { usuarios: [tarea.responsable_id], areaDeTarea: true }, tipo: 'finalizada',
      autorId: req.user.id, titulo: 'Entrega aprobada',
      mensaje: `Allianz aprobó «${tarea.nombre}». La tarea queda Finalizada y el material ya está disponible.`
    });

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 34. POST /api/v1/tareas/:id/cerrar-incumplimiento (ADM)
router.post('/:id/cerrar-incumplimiento', permitirRoles('ADM'), async (req, res) => {
  try {
    const { motivo } = req.body;
    if (!motivo) {
      return res.status(400).json({ ok: false, error: 'El motivo de cierre por incumplimiento es obligatorio' });
    }

    const { rows } = await db.query(
      `UPDATE tarea
       SET estado = 'cerrada_incumplimiento',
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
       VALUES ($1, $2, 'CERRADA_INCUMPLIMIENTO', $3)`,
      [req.params.id, req.user.id, JSON.stringify({ motivo })]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
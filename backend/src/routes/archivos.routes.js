const express = require('express');
const crypto = require('crypto');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken);

// Helper temporal para simular URL prefirmada hasta conectar SDK de MinIO/S3
const generarUrlPrefirmada = (storageKey, operacion = 'get') => {
  const base = process.env.STORAGE_PUBLIC_URL || 'https://storage.traceapp.local';
  const firma = crypto.randomBytes(12).toString('hex');
  return `${base}/${storageKey}?op=${operacion}&sig=${firma}&exp=900`;
};

// 26. POST /api/v1/tareas/:id/archivos (ADM, AGE)
router.post('/tareas/:id/archivos', permitirRoles('ADM', 'AGE'), async (req, res) => {
  try {
    const { nombre, tipo, descripcion = null } = req.body;
    if (!nombre || !tipo) {
      return res.status(400).json({ ok: false, error: 'nombre y tipo son obligatorios' });
    }

    const tareaRes = await db.query('SELECT id FROM tarea WHERE id = $1', [req.params.id]);
    if (tareaRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const verRes = await db.query(
      'SELECT COALESCE(MAX(version), 0)::int AS max_ver FROM archivo WHERE tarea_id = $1 AND tipo = $2',
      [req.params.id, tipo]
    );
    const nuevaVersion = verRes.rows[0].max_ver + 1;
    const storageKey = `tareas/${req.params.id}/v${nuevaVersion}_${Date.now()}_${nombre}`;

    const { rows } = await db.query(
      `INSERT INTO archivo (tarea_id, cargado_por, nombre, tipo, version, storage_key, descripcion)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [req.params.id, req.user.id, nombre, tipo, nuevaVersion, storageKey, descripcion]
    );

    if (tipo === 'entregable') {
      await db.query('UPDATE tarea SET sla_pausado = true WHERE id = $1', [req.params.id]);
      await db.query(
        `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
         VALUES ($1, $2, 'ENTREGABLE_CARGADO', $3)`,
        [req.params.id, req.user.id, JSON.stringify({ archivo_id: rows[0].id, version: nuevaVersion })]
      );
    }

    res.status(201).json({
      ok: true,
      data: rows[0],
      upload_url: generarUrlPrefirmada(storageKey, 'put')
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 27. GET /api/v1/archivos/:id/url (Todos - SOL solo si la tarea está finalizada)
router.get('/archivos/:id/url', async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT a.*, t.estado AS tarea_estado
       FROM archivo a
       JOIN tarea t ON t.id = a.tarea_id
       WHERE a.id = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Archivo no encontrado' });
    }

    const archivo = rows[0];
    if (req.user.rol === 'SOL' && archivo.tarea_estado !== 'finalizada') {
      return res.status(403).json({
        ok: false,
        error: 'El solicitante solo puede acceder a archivos cuando la tarea está finalizada'
      });
    }

    res.json({
      ok: true,
      url: generarUrlPrefirmada(archivo.storage_key, 'get'),
      expira_en_segundos: 900
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 28. DELETE /api/v1/archivos/:id (ADM, AGE - solo antes de enviar a revisión)
router.delete('/archivos/:id', permitirRoles('ADM', 'AGE'), async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT a.id, a.tarea_id, t.estado AS tarea_estado
       FROM archivo a
       JOIN tarea t ON t.id = a.tarea_id
       WHERE a.id = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Archivo no encontrado' });
    }

    if (['en_revision', 'finalizada', 'cancelada', 'cerrada_incumplimiento'].includes(rows[0].tarea_estado)) {
      return res.status(409).json({
        ok: false,
        error: 'No se puede eliminar un archivo una vez enviada la tarea a revisión o cerrada'
      });
    }

    await db.query('DELETE FROM archivo WHERE id = $1', [req.params.id]);
    res.json({ ok: true, mensaje: 'Archivo eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
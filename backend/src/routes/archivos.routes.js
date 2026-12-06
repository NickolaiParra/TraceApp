const express = require('express');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');
const almacenamiento = require('../services/almacenamiento');

const router = express.Router();
router.use(verificarToken);

const TIPOS = ['brief', 'entregable', 'adjunto_chat'];
const ESTADOS_BLOQUEADOS = ['en_revision', 'finalizada', 'cancelada', 'cerrada_incumplimiento'];

// 26. POST /api/v1/tareas/:id/archivos (ADM, AGE)
// Registra el archivo, numera la versión y devuelve upload_url: el cliente sube el contenido
// con PUT a esa URL (cuerpo binario) antes de que expire.
router.post('/tareas/:id/archivos', permitirRoles('ADM', 'AGE'), async (req, res) => {
  try {
    const { nombre, tipo, descripcion = null, tamano_bytes = null, mime = null } = req.body;
    if (!nombre || !tipo) {
      return res.status(400).json({ ok: false, error: 'nombre y tipo son obligatorios' });
    }
    if (!TIPOS.includes(tipo)) {
      return res.status(400).json({ ok: false, error: `tipo debe ser uno de: ${TIPOS.join(', ')}` });
    }
    if (req.user.rol === 'AGE' && tipo === 'brief') {
      return res.status(403).json({ ok: false, error: 'La agencia no puede cargar el brief' });
    }

    const tareaRes = await db.query('SELECT id FROM tarea WHERE id = $1', [req.params.id]);
    if (tareaRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }

    const archivo = await db.transaccion(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`archivo-${req.params.id}-${tipo}`]);
      // Las versiones eliminadas también cuentan, así un número de versión nunca se repite
      const verRes = await client.query(
        'SELECT COALESCE(MAX(version), 0)::int AS max_ver FROM archivo WHERE tarea_id = $1 AND tipo = $2',
        [req.params.id, tipo]
      );
      const nuevaVersion = verRes.rows[0].max_ver + 1;
      const storageKey = almacenamiento.crearClave({ tareaId: req.params.id, tipo, version: nuevaVersion, nombre });

      const { rows } = await client.query(
        `INSERT INTO archivo (tarea_id, cargado_por, nombre, tipo, version, storage_key, descripcion, tamano_bytes, mime)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [req.params.id, req.user.id, nombre, tipo, nuevaVersion, storageKey, descripcion, tamano_bytes, mime]
      );

      if (tipo === 'entregable') {
        await client.query('UPDATE tarea SET sla_pausado = true WHERE id = $1', [req.params.id]);
        await client.query(
          `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
           VALUES ($1, $2, 'ENTREGABLE_CARGADO', $3)`,
          [req.params.id, req.user.id, JSON.stringify({ archivo_id: rows[0].id, version: nuevaVersion })]
        );
      }
      return rows[0];
    });

    res.status(201).json({
      ok: true,
      data: archivo,
      upload_url: await almacenamiento.urlSubida(archivo.storage_key, { mime }),
      upload_method: 'PUT',
      expira_en_segundos: almacenamiento.EXPIRA_SEGUNDOS
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 54. GET /api/v1/tareas/:id/archivos?tipo=entregable (Todos - SOL solo si la tarea está finalizada)
router.get('/tareas/:id/archivos', async (req, res) => {
  try {
    const tareaRes = await db.query('SELECT estado FROM tarea WHERE id = $1', [req.params.id]);
    if (tareaRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tarea no encontrada' });
    }
    if (req.user.rol === 'SOL' && tareaRes.rows[0].estado !== 'finalizada') {
      return res.json({ ok: true, data: [] });
    }

    const valores = [req.params.id];
    let filtroTipo = '';
    if (req.query.tipo) {
      valores.push(req.query.tipo);
      filtroTipo = `AND a.tipo = $${valores.length}`;
    }
    const { rows } = await db.query(
      `SELECT a.*, u.nombre AS cargado_por_nombre
       FROM archivo a
       JOIN usuario u ON u.id = a.cargado_por
       WHERE a.tarea_id = $1 AND a.eliminado_at IS NULL ${filtroTipo}
       ORDER BY a.tipo, a.version DESC`,
      valores
    );
    res.json({ ok: true, data: rows });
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
       WHERE a.id = $1 AND a.eliminado_at IS NULL`,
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
      url: await almacenamiento.urlDescarga(archivo.storage_key),
      expira_en_segundos: almacenamiento.EXPIRA_SEGUNDOS
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 28. DELETE /api/v1/archivos/:id (ADM, AGE - solo antes de enviar a revisión)
// Borrado lógico: el registro y el archivo se conservan para la trazabilidad.
router.delete('/archivos/:id', permitirRoles('ADM', 'AGE'), async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT a.id, a.tarea_id, t.estado AS tarea_estado
       FROM archivo a
       JOIN tarea t ON t.id = a.tarea_id
       WHERE a.id = $1 AND a.eliminado_at IS NULL`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Archivo no encontrado' });
    }

    if (ESTADOS_BLOQUEADOS.includes(rows[0].tarea_estado)) {
      return res.status(409).json({
        ok: false,
        error: 'No se puede eliminar un archivo una vez enviada la tarea a revisión o cerrada'
      });
    }

    await db.query(
      'UPDATE archivo SET eliminado_at = NOW(), eliminado_por = $1 WHERE id = $2',
      [req.user.id, req.params.id]
    );
    await db.query(
      `INSERT INTO evento_tarea (tarea_id, actor_id, tipo, detalle)
       VALUES ($1, $2, 'ARCHIVO_ELIMINADO', $3)`,
      [rows[0].tarea_id, req.user.id, JSON.stringify({ archivo_id: req.params.id })]
    );
    res.json({ ok: true, mensaje: 'Archivo eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;

const express = require('express');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken);

const PREFIJO_VALIDO = /^[A-Z]{2,3}$/;

// Valida nombre y prefijo; devuelve { errores } por campo o los valores limpios.
const validarArea = async ({ nombre, prefijo }, id = null) => {
  const errores = {};
  const limpio = {
    nombre: String(nombre ?? '').trim(),
    prefijo: String(prefijo ?? '').trim().toUpperCase()
  };

  if (!limpio.nombre) errores.nombre = 'Escribe el nombre del área.';
  if (!PREFIJO_VALIDO.test(limpio.prefijo)) {
    errores.prefijo = 'Usa de 2 a 3 letras mayúsculas, sin tildes ni números.';
  }

  if (!errores.nombre || !errores.prefijo) {
    const { rows } = await db.query(
      `SELECT nombre, prefijo FROM area
       WHERE (lower(nombre) = lower($1) OR prefijo = $2) AND ($3::uuid IS NULL OR id <> $3)`,
      [limpio.nombre, limpio.prefijo, id]
    );
    if (rows.some((r) => r.nombre.toLowerCase() === limpio.nombre.toLowerCase())) {
      errores.nombre = 'Ya existe un área con este nombre.';
    }
    if (rows.some((r) => r.prefijo === limpio.prefijo)) {
      errores.prefijo = 'Ese prefijo ya lo usa otra área.';
    }
  }

  return { errores, limpio };
};

// 40. GET /api/v1/areas (Todos) · solo activas; ?todas=true (ADM) incluye desactivadas y conteos
router.get('/', async (req, res) => {
  try {
    const todas = req.query.todas === 'true' && req.user.rol === 'ADM';
    const { rows } = await db.query(
      `SELECT a.*,
              (SELECT COUNT(*)::int FROM tarea t WHERE t.area_id = a.id) AS total_tareas,
              (SELECT COUNT(*)::int FROM usuario u WHERE u.area_id = a.id AND u.activo) AS total_usuarios
       FROM area a
       ${todas ? '' : 'WHERE a.activo'}
       ORDER BY a.nombre ASC`
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 41. POST /api/v1/areas (ADM)
router.post('/', permitirRoles('ADM'), async (req, res) => {
  try {
    const { errores, limpio } = await validarArea(req.body);
    if (Object.keys(errores).length) {
      return res.status(400).json({ ok: false, error: 'Revisa los campos marcados', errores });
    }

    const { rows } = await db.query(
      'INSERT INTO area (nombre, prefijo) VALUES ($1, $2) RETURNING *',
      [limpio.nombre, limpio.prefijo]
    );
    res.status(201).json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 42. PATCH /api/v1/areas/:id (ADM) · el prefijo no cambia si el área ya tiene tareas
router.patch('/:id', permitirRoles('ADM'), async (req, res) => {
  try {
    const actualRes = await db.query(
      `SELECT a.*, (SELECT COUNT(*)::int FROM tarea t WHERE t.area_id = a.id) AS total_tareas
       FROM area a WHERE a.id = $1`,
      [req.params.id]
    );
    if (actualRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Área no encontrada' });
    }
    const actual = actualRes.rows[0];

    const { errores, limpio } = await validarArea(
      { nombre: req.body.nombre ?? actual.nombre, prefijo: req.body.prefijo ?? actual.prefijo },
      req.params.id
    );
    if (limpio.prefijo !== actual.prefijo && actual.total_tareas > 0) {
      errores.prefijo = 'El prefijo no se puede cambiar porque el área ya tiene tareas.';
    }
    if (Object.keys(errores).length) {
      return res.status(400).json({ ok: false, error: 'Revisa los campos marcados', errores });
    }

    const data = await db.transaccion(async (client) => {
      const { rows } = await client.query(
        'UPDATE area SET nombre = $1, prefijo = $2 WHERE id = $3 RETURNING *',
        [limpio.nombre, limpio.prefijo, req.params.id]
      );
      // Mantiene sincronizado el texto de área de las cuentas (compatibilidad con usuario.area)
      await client.query('UPDATE usuario SET area = $1 WHERE area_id = $2', [limpio.nombre, req.params.id]);
      return rows[0];
    });

    res.json({ ok: true, data });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 43. PATCH /api/v1/areas/:id/estado (ADM) · borrado lógico: sale de los selectores,
// sus tareas, cuentas y prefijo se conservan
router.patch('/:id/estado', permitirRoles('ADM'), async (req, res) => {
  try {
    const { activo } = req.body;
    if (typeof activo !== 'boolean') {
      return res.status(400).json({ ok: false, error: 'activo (true/false) es obligatorio' });
    }

    const { rows } = await db.query(
      'UPDATE area SET activo = $1 WHERE id = $2 RETURNING *',
      [activo, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Área no encontrada' });
    }
    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;

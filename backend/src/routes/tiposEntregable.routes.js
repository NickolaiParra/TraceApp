const express = require('express');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken);

const enteroPositivo = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

// Valida los campos del tipo; con parcial=true solo revisa los que llegan.
const validarTipo = async (d, id = null, parcial = false) => {
  const errores = {};
  const presente = (campo) => !parcial || d[campo] !== undefined;

  if (presente('nombre') && !String(d.nombre ?? '').trim()) errores.nombre = 'Escribe el nombre del tipo.';
  if (presente('ans_entrega_h') && !enteroPositivo(d.ans_entrega_h)) {
    errores.ans_entrega_h = 'Escribe un número entero de horas mayor que 0.';
  }
  if (presente('ans_ajuste_h') && !enteroPositivo(d.ans_ajuste_h)) {
    errores.ans_ajuste_h = 'Escribe un número entero de horas mayor que 0.';
  }
  if (presente('max_rondas') && (!enteroPositivo(d.max_rondas) || Number(d.max_rondas) > 10)) {
    errores.max_rondas = 'Escribe un número entre 1 y 10.';
  }

  if (!errores.nombre && d.nombre !== undefined) {
    const { rows } = await db.query(
      'SELECT 1 FROM tipo_entregable WHERE lower(nombre) = lower($1) AND ($2::uuid IS NULL OR id <> $2)',
      [String(d.nombre).trim(), id]
    );
    if (rows.length) errores.nombre = 'Ya existe un tipo con este nombre.';
  }
  return errores;
};

// 7. GET /api/v1/tipos-entregable (Todos) · incluye desactivados (las tareas antiguas conservan su ANS);
// ?activos=true deja solo los activos para el formulario de nueva tarea
router.get('/', async (req, res) => {
  try {
    const soloActivos = req.query.activos === 'true';
    const { rows } = await db.query(
      `SELECT te.*,
              (SELECT COUNT(*)::int FROM tarea t WHERE t.tipo_id = te.id) AS total_tareas
       FROM tipo_entregable te
       ${soloActivos ? 'WHERE te.activo' : ''}
       ORDER BY te.nombre ASC`
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 44. POST /api/v1/tipos-entregable (ADM)
router.post('/', permitirRoles('ADM'), async (req, res) => {
  try {
    const errores = await validarTipo(req.body);
    if (Object.keys(errores).length) {
      return res.status(400).json({ ok: false, error: 'Revisa los campos marcados', errores });
    }

    const { nombre, ans_entrega_h, ans_ajuste_h, max_rondas } = req.body;
    const { rows } = await db.query(
      `INSERT INTO tipo_entregable (nombre, ans_entrega_h, ans_ajuste_h, max_rondas)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [String(nombre).trim(), Number(ans_entrega_h), Number(ans_ajuste_h), Number(max_rondas)]
    );
    res.status(201).json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 8. PATCH /api/v1/tipos-entregable/:id (ADM) · el nombre no cambia si ya hay tareas de ese tipo
router.patch('/:id', permitirRoles('ADM'), async (req, res) => {
  try {
    const actualRes = await db.query(
      `SELECT te.nombre, (SELECT COUNT(*)::int FROM tarea t WHERE t.tipo_id = te.id) AS total_tareas
       FROM tipo_entregable te WHERE te.id = $1`,
      [req.params.id]
    );
    if (actualRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tipo de entregable no encontrado' });
    }

    const errores = await validarTipo(req.body, req.params.id, true);
    const { ans_entrega_h, ans_ajuste_h, max_rondas } = req.body;
    const nombre = req.body.nombre !== undefined ? String(req.body.nombre).trim() : undefined;
    const actual = actualRes.rows[0];
    if (nombre !== undefined && nombre !== actual.nombre && actual.total_tareas > 0) {
      errores.nombre = 'El nombre no se puede cambiar porque ya hay tareas de este tipo.';
    }
    if (Object.keys(errores).length) {
      return res.status(400).json({ ok: false, error: 'Revisa los campos marcados', errores });
    }

    const { rows } = await db.query(
      `UPDATE tipo_entregable
       SET nombre        = COALESCE($1, nombre),
           ans_entrega_h = COALESCE($2, ans_entrega_h),
           ans_ajuste_h  = COALESCE($3, ans_ajuste_h),
           max_rondas    = COALESCE($4, max_rondas)
       WHERE id = $5
       RETURNING *`,
      [nombre ?? null, ans_entrega_h ?? null, ans_ajuste_h ?? null, max_rondas ?? null, req.params.id]
    );

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 45. PATCH /api/v1/tipos-entregable/:id/estado (ADM) · borrado lógico
router.patch('/:id/estado', permitirRoles('ADM'), async (req, res) => {
  try {
    const { activo } = req.body;
    if (typeof activo !== 'boolean') {
      return res.status(400).json({ ok: false, error: 'activo (true/false) es obligatorio' });
    }

    const { rows } = await db.query(
      'UPDATE tipo_entregable SET activo = $1 WHERE id = $2 RETURNING *',
      [activo, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tipo de entregable no encontrado' });
    }
    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;

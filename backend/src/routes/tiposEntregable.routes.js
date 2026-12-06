const express = require('express');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(verificarToken);

// 7. GET /api/v1/tipos-entregable (ADM, AGE)
router.get('/', permitirRoles('ADM', 'AGE'), async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM tipo_entregable ORDER BY nombre ASC');
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 8. PATCH /api/v1/tipos-entregable/:id (ADM)
router.patch('/:id', permitirRoles('ADM'), async (req, res) => {
  try {
    const { ans_entrega_h, ans_ajuste_h, max_rondas, nombre } = req.body;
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

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Tipo de entregable no encontrado' });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
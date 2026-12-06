const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(verificarToken, permitirRoles('ADM'));

// 4. GET /api/v1/usuarios?rol=REV&activo=true (ADM)
router.get('/', async (req, res) => {
  try {
    const { rol, activo } = req.query;
    const filtros = [];
    const valores = [];

    if (rol) {
      valores.push(rol);
      filtros.push(`rol = $${valores.length}`);
    }
    if (activo !== undefined) {
      valores.push(activo === 'true');
      filtros.push(`activo = $${valores.length}`);
    }

    const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
    const { rows } = await db.query(
      `SELECT id, nombre, email, rol, area, activo FROM usuario ${where} ORDER BY nombre ASC`,
      valores
    );

    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 5. POST /api/v1/usuarios (ADM)
router.post('/', async (req, res) => {
  try {
    const { nombre, email, password, rol, area = null } = req.body;
    if (!nombre || !email || !password || !rol) {
      return res.status(400).json({
        ok: false,
        error: 'nombre, email, password y rol son obligatorios'
      });
    }

    const existe = await db.query('SELECT id FROM usuario WHERE email = $1', [email]);
    if (existe.rows.length > 0) {
      return res.status(409).json({ ok: false, error: 'El email ya está registrado' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const { rows } = await db.query(
      `INSERT INTO usuario (nombre, email, password_hash, rol, area, activo)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING id, nombre, email, rol, area, activo`,
      [nombre, email, password_hash, rol, area]
    );

    res.status(201).json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 6. PATCH /api/v1/usuarios/:id (ADM)
router.patch('/:id', async (req, res) => {
  try {
    const { nombre, rol, area, activo } = req.body;
    const { rows } = await db.query(
      `UPDATE usuario
       SET nombre = COALESCE($1, nombre),
           rol    = COALESCE($2, rol),
           area   = COALESCE($3, area),
           activo = COALESCE($4, activo)
       WHERE id = $5
       RETURNING id, nombre, email, rol, area, activo`,
      [nombre ?? null, rol ?? null, area ?? null, activo ?? null, req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
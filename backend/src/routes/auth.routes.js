const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { verificarToken, revocarToken } = require('../middleware/auth.middleware');

const router = express.Router();

const CAMPOS_USUARIO = `u.id, u.nombre, u.email, u.rol, u.cargo, u.area, u.area_id,
       a.nombre AS area_nombre, a.prefijo AS area_prefijo, u.activo, u.ultimo_acceso`;

// 1. POST /api/v1/auth/login (Público)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'email y password son obligatorios' });
    }

    const { rows } = await db.query(
      'SELECT id, password_hash, rol, activo FROM usuario WHERE lower(email) = lower($1)',
      [String(email).trim()]
    );

    if (rows.length === 0 || !rows[0].activo) {
      return res.status(401).json({ ok: false, error: 'Credenciales inválidas o usuario inactivo' });
    }

    const valido = await bcrypt.compare(password, rows[0].password_hash);
    if (!valido) {
      return res.status(401).json({ ok: false, error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      { id: rows[0].id, rol: rows[0].rol },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    await db.query('UPDATE usuario SET ultimo_acceso = NOW() WHERE id = $1', [rows[0].id]);
    const usuarioRes = await db.query(
      `SELECT ${CAMPOS_USUARIO} FROM usuario u LEFT JOIN area a ON a.id = u.area_id WHERE u.id = $1`,
      [rows[0].id]
    );

    res.json({ ok: true, token, rol: rows[0].rol, usuario: usuarioRes.rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 2. POST /api/v1/auth/logout (Todos) · el token queda revocado en la base
router.post('/logout', verificarToken, async (req, res) => {
  try {
    await revocarToken(req.token);
    res.json({ ok: true, mensaje: 'Sesión cerrada correctamente' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 3. GET /api/v1/auth/me (Todos)
router.get('/me', verificarToken, async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT ${CAMPOS_USUARIO} FROM usuario u LEFT JOIN area a ON a.id = u.area_id WHERE u.id = $1`,
      [req.user.id]
    );
    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;

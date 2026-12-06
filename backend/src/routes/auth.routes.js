const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { verificarToken, revocarToken } = require('../middleware/auth.middleware');

const router = express.Router();

// 1. POST /api/v1/auth/login (Público)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'email y password son obligatorios' });
    }

    const { rows } = await db.query(
      'SELECT id, nombre, email, password_hash, rol, area, activo FROM usuario WHERE email = $1',
      [email]
    );

    if (rows.length === 0 || !rows[0].activo) {
      return res.status(401).json({ ok: false, error: 'Credenciales inválidas o usuario inactivo' });
    }

    const user = rows[0];
    const valido = await bcrypt.compare(password, user.password_hash);
    if (!valido) {
      return res.status(401).json({ ok: false, error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      { id: user.id, rol: user.rol },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    delete user.password_hash;
    res.json({ ok: true, token, rol: user.rol, usuario: user });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 2. POST /api/v1/auth/logout (Todos)
router.post('/logout', verificarToken, (req, res) => {
  revocarToken(req.token);
  res.json({ ok: true, mensaje: 'Sesión cerrada correctamente' });
});

// 3. GET /api/v1/auth/me (Todos)
router.get('/me', verificarToken, (req, res) => {
  res.json({ ok: true, data: req.user });
});

module.exports = router;
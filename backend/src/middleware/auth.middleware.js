const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Lista en memoria de tokens cerrados con /auth/logout
const tokensRevocados = new Set();

const revocarToken = (token) => {
  if (token) tokensRevocados.add(token);
};

// Valida JWT y verifica que el usuario siga activo en Neon
const verificarToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ ok: false, error: 'Token de sesión requerido' });
    }

    const token = authHeader.slice(7);
    if (tokensRevocados.has(token)) {
      return res.status(401).json({ ok: false, error: 'Sesión cerrada o token revocado' });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const { rows } = await db.query(
      'SELECT id, nombre, email, rol, area, activo FROM usuario WHERE id = $1',
      [payload.id]
    );

    if (rows.length === 0 || !rows[0].activo) {
      return res.status(401).json({ ok: false, error: 'Usuario inactivo o inexistente' });
    }

    req.user = rows[0];
    req.token = token;
    next();
  } catch (error) {
    return res.status(401).json({ ok: false, error: 'Token inválido o expirado' });
  }
};

// Restringe el acceso según los roles permitidos por el Mapa de API
const permitirRoles = (...rolesPermitidos) => (req, res, next) => {
  if (!req.user || !rolesPermitidos.includes(req.user.rol)) {
    return res.status(403).json({
      ok: false,
      error: 'No tienes permisos para acceder a este recurso'
    });
  }
  next();
};

// RNF-01: Enmascaramiento de usuarios internos (ADM, REV, SOL) para el rol AGE
const enmascararNombre = (nombre, rolPropietario, rolSolicitantePeticion) => {
  if (rolSolicitantePeticion === 'AGE' && ['ADM', 'REV', 'SOL'].includes(rolPropietario)) {
    return 'Cliente Allianz';
  }
  return nombre;
};

module.exports = {
  verificarToken,
  permitirRoles,
  revocarToken,
  enmascararNombre
};
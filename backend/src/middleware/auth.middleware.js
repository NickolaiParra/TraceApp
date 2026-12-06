const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Tokens cerrados con /auth/logout. Se guarda solo su hash en la tabla token_revocado,
// así la sesión sigue cerrada aunque el servidor se reinicie.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const revocarToken = async (token) => {
  if (!token) return;
  const payload = jwt.decode(token);
  const expira = payload?.exp ? new Date(payload.exp * 1000) : new Date(Date.now() + 8 * 3600 * 1000);
  await db.query('DELETE FROM token_revocado WHERE expira_at < NOW()');
  await db.query(
    `INSERT INTO token_revocado (hash, expira_at) VALUES ($1, $2)
     ON CONFLICT (hash) DO NOTHING`,
    [hashToken(token), expira]
  );
};

// Valida JWT y verifica que el usuario siga activo en Neon
const verificarToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ ok: false, error: 'Token de sesión requerido' });
    }

    const token = authHeader.slice(7);
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const [revocado, { rows }] = await Promise.all([
      db.query('SELECT 1 FROM token_revocado WHERE hash = $1', [hashToken(token)]),
      db.query(
        'SELECT id, nombre, email, rol, area, area_id, activo FROM usuario WHERE id = $1',
        [payload.id]
      )
    ]);

    if (revocado.rows.length > 0) {
      return res.status(401).json({ ok: false, error: 'Sesión cerrada o token revocado' });
    }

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
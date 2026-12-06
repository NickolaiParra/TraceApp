const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { verificarToken, permitirRoles } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(verificarToken, permitirRoles('ADM'));

const ROLES = ['ADM', 'AGE', 'REV', 'SOL'];
const ROLES_CON_AREA = ['REV', 'SOL'];
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SELECT_USUARIO = `
  SELECT u.id, u.nombre, u.email, u.rol, u.cargo, u.area, u.area_id,
         a.nombre AS area_nombre, a.prefijo AS area_prefijo, u.activo, u.ultimo_acceso
  FROM usuario u
  LEFT JOIN area a ON a.id = u.area_id`;

// Resuelve el área por area_id o, por compatibilidad, por el texto "area" (nombre o prefijo).
const resolverArea = async ({ area_id, area }) => {
  if (area_id) {
    const { rows } = await db.query('SELECT id, nombre FROM area WHERE id = $1', [area_id]);
    return rows[0] || null;
  }
  if (area) {
    const { rows } = await db.query(
      'SELECT id, nombre FROM area WHERE lower(nombre) = lower($1) OR prefijo = upper($1)',
      [String(area).trim()]
    );
    return rows[0] || null;
  }
  return null;
};

// 4. GET /api/v1/usuarios?rol=REV&activo=true&area_id=… (ADM)
router.get('/', async (req, res) => {
  try {
    const { rol, activo, area_id } = req.query;
    const filtros = [];
    const valores = [];

    if (rol) {
      valores.push(rol);
      filtros.push(`u.rol = $${valores.length}`);
    }
    if (activo !== undefined) {
      valores.push(activo === 'true');
      filtros.push(`u.activo = $${valores.length}`);
    }
    if (area_id) {
      valores.push(area_id);
      filtros.push(`u.area_id = $${valores.length}`);
    }

    const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
    const { rows } = await db.query(`${SELECT_USUARIO} ${where} ORDER BY u.nombre ASC`, valores);

    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 5. POST /api/v1/usuarios (ADM) · la cuenta nace activa
router.post('/', async (req, res) => {
  try {
    const { nombre, email, password, rol, cargo = null } = req.body;
    const errores = {};
    const correo = String(email ?? '').trim().toLowerCase();

    if (!String(nombre ?? '').trim()) errores.nombre = 'Escribe el nombre completo.';
    if (!correo) errores.email = 'Escribe el correo corporativo.';
    else if (!CORREO_VALIDO.test(correo)) errores.email = 'El correo no es válido.';
    if (!password || String(password).length < 8) errores.password = 'La contraseña debe tener al menos 8 caracteres.';
    if (!ROLES.includes(rol)) errores.rol = 'Selecciona un rol válido (ADM, AGE, REV, SOL).';

    const area = await resolverArea(req.body);
    if (ROLES_CON_AREA.includes(rol) && !area) errores.area_id = 'El área es obligatoria para este rol.';

    if (correo && !errores.email) {
      const existe = await db.query('SELECT 1 FROM usuario WHERE lower(email) = $1', [correo]);
      if (existe.rows.length) errores.email = 'Ya existe una cuenta con este correo.';
    }
    if (Object.keys(errores).length) {
      const conflicto = errores.email === 'Ya existe una cuenta con este correo.' && Object.keys(errores).length === 1;
      return res.status(conflicto ? 409 : 400).json({ ok: false, error: 'Revisa los campos marcados', errores });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const conArea = area; // obligatoria para REV y SOL, opcional para los demás
    const { rows } = await db.query(
      `INSERT INTO usuario (nombre, email, password_hash, rol, cargo, area, area_id, activo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true)
       RETURNING id`,
      [String(nombre).trim(), correo, password_hash, rol, cargo, conArea?.nombre ?? null, conArea?.id ?? null]
    );

    const creado = await db.query(`${SELECT_USUARIO} WHERE u.id = $1`, [rows[0].id]);
    res.status(201).json({ ok: true, data: creado.rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 6. PATCH /api/v1/usuarios/:id (ADM) · nombre, rol, cargo, área, contraseña o estado
router.patch('/:id', async (req, res) => {
  try {
    const { nombre, rol, cargo, activo, password } = req.body;
    const actualRes = await db.query('SELECT id, rol, area_id FROM usuario WHERE id = $1', [req.params.id]);
    if (actualRes.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    }
    const actual = actualRes.rows[0];
    const esPropio = actual.id === req.user.id;

    if (rol !== undefined && !ROLES.includes(rol)) {
      return res.status(400).json({ ok: false, error: 'Rol no válido' });
    }
    if (esPropio && rol !== undefined && rol !== actual.rol) {
      return res.status(400).json({ ok: false, error: 'No puedes cambiar tu propio rol' });
    }
    if (esPropio && activo === false) {
      return res.status(400).json({ ok: false, error: 'No puedes desactivar tu propia cuenta' });
    }
    if (password !== undefined && String(password).length < 8) {
      return res.status(400).json({ ok: false, error: 'La contraseña debe tener al menos 8 caracteres' });
    }

    const rolFinal = rol ?? actual.rol;
    const cambiaArea = req.body.area_id !== undefined || req.body.area !== undefined;
    let area = null;
    if (cambiaArea) {
      area = await resolverArea(req.body);
      if ((req.body.area_id || req.body.area) && !area) {
        return res.status(400).json({ ok: false, error: 'El área no existe' });
      }
    }
    const areaIdFinal = cambiaArea ? (area?.id ?? null) : actual.area_id;
    if (ROLES_CON_AREA.includes(rolFinal) && !areaIdFinal) {
      return res.status(400).json({ ok: false, error: 'El área es obligatoria para este rol' });
    }

    const password_hash = password !== undefined ? await bcrypt.hash(password, 10) : null;
    await db.query(
      `UPDATE usuario
       SET nombre        = COALESCE($1, nombre),
           rol           = $2,
           cargo         = COALESCE($3, cargo),
           activo        = COALESCE($4, activo),
           area_id       = $5,
           area          = CASE WHEN $8 THEN (SELECT nombre FROM area WHERE id = $5) ELSE area END,
           password_hash = COALESCE($6, password_hash)
       WHERE id = $7`,
      [nombre ?? null, rolFinal, cargo ?? null, activo ?? null, areaIdFinal, password_hash, req.params.id, cambiaArea]
    );

    const { rows } = await db.query(`${SELECT_USUARIO} WHERE u.id = $1`, [req.params.id]);
    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// 46. PATCH /api/v1/usuarios/:id/estado (ADM) · borrado lógico: al desactivar pierde el acceso de inmediato
router.patch('/:id/estado', async (req, res) => {
  try {
    const { activo } = req.body;
    if (typeof activo !== 'boolean') {
      return res.status(400).json({ ok: false, error: 'activo (true/false) es obligatorio' });
    }
    if (req.params.id === req.user.id && !activo) {
      return res.status(400).json({ ok: false, error: 'No puedes desactivar tu propia cuenta' });
    }

    const { rowCount } = await db.query('UPDATE usuario SET activo = $1 WHERE id = $2', [activo, req.params.id]);
    if (rowCount === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    }

    const { rows } = await db.query(`${SELECT_USUARIO} WHERE u.id = $1`, [req.params.id]);
    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;

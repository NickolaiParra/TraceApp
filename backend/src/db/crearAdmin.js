// Crea la primera cuenta de Administrador (ADM) en una instalación nueva.
//
// Usa ADMIN_NOMBRE, ADMIN_EMAIL y ADMIN_PASSWORD (variables de entorno). Solo actúa si la base
// todavía no tiene ningún administrador, así que no cambia nada en una base que ya está en uso.
// - Al arrancar el servidor, si esas variables están definidas.
// - A mano: `npm run crear-admin` dentro de backend/.
const { cifrarContrasena } = require('../config/contrasenas');
const db = require('../config/db');

const crearAdminInicial = async () => {
  const nombre = (process.env.ADMIN_NOMBRE || 'Administrador').trim();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || !password) return { creado: false, motivo: 'Faltan ADMIN_EMAIL o ADMIN_PASSWORD' };
  if (password.length < 8) return { creado: false, motivo: 'ADMIN_PASSWORD debe tener al menos 8 caracteres' };

  const { rows } = await db.query("SELECT 1 FROM usuario WHERE rol = 'ADM' LIMIT 1");
  if (rows.length) return { creado: false, motivo: 'Ya existe un administrador' };

  const hash = await cifrarContrasena(password);
  await db.query(
    `INSERT INTO usuario (nombre, email, password_hash, rol, activo) VALUES ($1, $2, $3, 'ADM', true)`,
    [nombre, email, hash]
  );
  return { creado: true, motivo: `Administrador creado: ${email}` };
};

module.exports = { crearAdminInicial };

if (require.main === module) {
  require('dotenv').config();
  const { migrar } = require('./migrar');
  migrar()
    .then(() => crearAdminInicial())
    .then(({ motivo }) => {
      console.log(motivo);
      process.exit(0);
    })
    .catch((error) => {
      console.error('Error:', error.message);
      process.exit(1);
    });
}

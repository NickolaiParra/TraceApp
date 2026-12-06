const { Pool, types } = require('pg');

// Las columnas DATE se devuelven como texto 'YYYY-MM-DD' (sin conversión de zona horaria)
types.setTypeParser(1082, (valor) => valor);
require('dotenv').config();

// Neon exige SSL. Una base local (localhost) o PGSSL=false se conecta sin SSL.
const esLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || '');
const usarSsl = process.env.PGSSL !== 'false' && !esLocal;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: usarSsl ? { rejectUnauthorized: false } : false
});

// Ejecuta fn(client) dentro de una transacción; revierte todo si algo falla.
const transaccion = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  query: (text, params) => pool.query(text, params),
  transaccion,
  pool
};

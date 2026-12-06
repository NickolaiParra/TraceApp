// Aplica las migraciones pendientes de src/db/migraciones en orden, una sola vez cada una.
// Se ejecuta al arrancar el servidor y también con `npm run migrar`.
const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const CARPETA = path.join(__dirname, 'migraciones');
const LLAVE_BLOQUEO = 7317001; // evita que dos servidores migren al mismo tiempo

const migrar = async () => {
  const archivos = fs.readdirSync(CARPETA).filter((f) => f.endsWith('.js')).sort();
  const aplicadas = [];

  await db.transaccion(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [LLAVE_BLOQUEO]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migracion (
        nombre text PRIMARY KEY,
        aplicada_at timestamptz NOT NULL DEFAULT now()
      )`);

    const { rows } = await client.query('SELECT nombre FROM schema_migracion');
    const hechas = new Set(rows.map((r) => r.nombre));

    for (const archivo of archivos) {
      if (hechas.has(archivo)) continue;
      const { up } = require(path.join(CARPETA, archivo));
      await up(client);
      await client.query('INSERT INTO schema_migracion (nombre) VALUES ($1)', [archivo]);
      aplicadas.push(archivo);
    }
  });

  return aplicadas;
};

module.exports = { migrar };

if (require.main === module) {
  migrar()
    .then((aplicadas) => {
      console.log(aplicadas.length ? `Migraciones aplicadas: ${aplicadas.join(', ')}` : 'La base ya estaba al día');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Error al migrar:', error.message);
      process.exit(1);
    });
}

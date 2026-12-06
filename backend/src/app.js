const express = require('express');
const cors = require('cors');
const db = require('./config/db');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Endpoint de prueba para confirmar que todos están conectados a Neon
app.get('/api/v1/health', async (req, res) => {
  try {
    const result = await db.query('SELECT COUNT(*) AS total_usuarios FROM usuario');
    res.json({
      ok: true,
      mensaje: 'Conectado a PostgreSQL en Neon.tech',
      usuarios_registrados: result.rows[0].total_usuarios
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Servidor TraceApp corriendo en http://localhost:${PORT}`);
});
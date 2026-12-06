const express = require('express');
const cors = require('cors');
const db = require('./config/db');
require('dotenv').config();

const authRoutes = require('./routes/auth.routes');
const usuariosRoutes = require('./routes/usuarios.routes');
const tiposEntregableRoutes = require('./routes/tiposEntregable.routes');
const proyectosRoutes = require('./routes/proyectos.routes');
const tareasRoutes = require('./routes/tareas.routes');
const archivosRoutes = require('./routes/archivos.routes');
const revisionesRoutes = require('./routes/revisiones.routes');
const indicadoresRoutes = require('./routes/indicadores.routes');
const notificacionesRoutes = require('./routes/notificaciones.routes');

const app = express();
app.use(cors());
app.use(express.json());

// Salud del servidor (verificación rápida de Neon)
app.get('/api/v1/health', async (req, res) => {
  try {
    const result = await db.query('SELECT COUNT(*) AS total_usuarios FROM usuario');
    res.json({
      ok: true,
      mensaje: 'TraceApp API v2.0 operativa',
      usuarios_registrados: Number(result.rows[0].total_usuarios)
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// Módulo 1: Sesión y Usuarios (6)
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/usuarios', usuariosRoutes);

// Módulo 2: Catálogos y Proyectos (6)
app.use('/api/v1/tipos-entregable', tiposEntregableRoutes);
app.use('/api/v1/proyectos', proyectosRoutes);

// Módulo 3 y 5: Tareas, SLA y Revisiones (13 + 6 = 19)
app.use('/api/v1/tareas', tareasRoutes);
app.use('/api/v1/tareas', revisionesRoutes);

// Módulo 4: Archivos y Entregables (3)
app.use('/api/v1', archivosRoutes);

// Módulo 6: Indicadores y Notificaciones (5)
app.use('/api/v1/indicadores', indicadoresRoutes);
app.use('/api/v1/notificaciones', notificacionesRoutes);

// Manejo de rutas inexistentes
app.use((req, res) => {
  res.status(404).json({ ok: false, error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Servidor TraceApp (39 endpoints) corriendo en http://localhost:${PORT}`);
});
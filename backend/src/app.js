const express = require('express');
const cors = require('cors');
const db = require('./config/db');
const { migrar } = require('./db/migrar');
const { crearAdminInicial } = require('./db/crearAdmin');
const { cabecerasSeguridad } = require('./middleware/cabecerasSeguridad');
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
const areasRoutes = require('./routes/areas.routes');
const almacenamientoRoutes = require('./routes/almacenamiento.routes');
const bandejaRevisorRoutes = require('./routes/bandejaRevisor.routes');

const app = express();
// La API corre detrás del proxy de Railway: req.ip toma la IP real del cliente
// (la usa el límite de intentos de inicio de sesión).
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(cabecerasSeguridad);
// CORS_ORIGIN: orígenes permitidos separados por coma (por ejemplo la URL del frontend).
// Sin definir, se acepta cualquier origen (desarrollo).
const origenes = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
app.use(cors(origenes.length ? { origin: origenes } : undefined));

// Subida/descarga con URL firmada (almacenamiento local). Va antes de express.json y de las
// rutas con token porque se autoriza con la firma de la URL.
app.use('/api/v1/almacenamiento', almacenamientoRoutes);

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

// Módulo 1: Sesión y Usuarios (7)
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/usuarios', usuariosRoutes);

// Módulo 2: Áreas, catálogos y proyectos (12)
app.use('/api/v1/areas', areasRoutes);
app.use('/api/v1/tipos-entregable', tiposEntregableRoutes);
app.use('/api/v1/proyectos', proyectosRoutes);

// Módulo 3 y 5: Tareas, chat, notas internas, SLA, revisiones y borrador de ajustes (16 + 9 + 1 = 26)
app.use('/api/v1/tareas', tareasRoutes);
app.use('/api/v1/tareas', revisionesRoutes);
app.use('/api/v1/revisiones', bandejaRevisorRoutes);

// Módulo 4: Archivos y Entregables (4)
app.use('/api/v1', archivosRoutes);

// Módulo 6: Indicadores y Notificaciones (6)
app.use('/api/v1/indicadores', indicadoresRoutes);
app.use('/api/v1/notificaciones', notificacionesRoutes);

// Manejo de rutas inexistentes
app.use((req, res) => {
  res.status(404).json({ ok: false, error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});

const PORT = process.env.PORT || 4000;

// Aplica las migraciones pendientes (solo agregan tablas y columnas), crea el primer
// administrador si es una instalación nueva con ADMIN_EMAIL y ADMIN_PASSWORD, y luego arranca
migrar()
  .then(async (aplicadas) => {
    if (aplicadas.length) console.log(`Migraciones aplicadas: ${aplicadas.join(', ')}`);
    if (process.env.ADMIN_EMAIL) {
      const { creado, motivo } = await crearAdminInicial();
      if (creado) console.log(motivo);
    }
  })
  .catch((error) => console.error('No se pudieron aplicar las migraciones:', error.message))
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`Servidor TraceApp (57 endpoints) corriendo en http://localhost:${PORT}`);
    });
  });
// Límite de intentos fallidos de inicio de sesión (OWASP ASVS, citado en el RNF-07).
// Cuenta los fallos por correo y por IP dentro de una ventana de 15 minutos. Al pasar el
// límite, /auth/login responde 429 hasta que termine la ventana. Un ingreso correcto
// borra el contador de ese correo.
// Los contadores viven en memoria: se pierden al reiniciar el servidor, lo cual es aceptable
// para una sola instancia de la API.

const VENTANA_MS = 15 * 60 * 1000;
const MAX_POR_CORREO = 5;
const MAX_POR_IP = 20;

const fallos = new Map(); // clave -> { cuenta, desde }

const vigente = (clave) => {
  const registro = fallos.get(clave);
  if (!registro) return null;
  if (Date.now() - registro.desde > VENTANA_MS) {
    fallos.delete(clave);
    return null;
  }
  return registro;
};

const limpiarVencidos = () => {
  const ahora = Date.now();
  for (const [clave, registro] of fallos) {
    if (ahora - registro.desde > VENTANA_MS) fallos.delete(clave);
  }
};
setInterval(limpiarVencidos, VENTANA_MS).unref();

const claves = (req) => ({
  correo: `correo:${String(req.body?.email || '').trim().toLowerCase()}`,
  ip: `ip:${req.ip}`
});

const minutosRestantes = (registro) =>
  Math.max(1, Math.ceil((registro.desde + VENTANA_MS - Date.now()) / 60000));

// Middleware: se pone antes de la ruta de login
const verificarIntentos = (req, res, next) => {
  const { correo, ip } = claves(req);
  const porCorreo = vigente(correo);
  const porIp = vigente(ip);
  const bloqueo = (porCorreo && porCorreo.cuenta >= MAX_POR_CORREO && porCorreo)
    || (porIp && porIp.cuenta >= MAX_POR_IP && porIp);

  if (bloqueo) {
    const minutos = minutosRestantes(bloqueo);
    res.set('Retry-After', String(minutos * 60));
    return res.status(429).json({
      ok: false,
      error: `Demasiados intentos fallidos. Espera ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} antes de volver a intentarlo.`
    });
  }
  next();
};

const registrarFallo = (req) => {
  for (const clave of Object.values(claves(req))) {
    const registro = vigente(clave);
    if (registro) registro.cuenta += 1;
    else fallos.set(clave, { cuenta: 1, desde: Date.now() });
  }
};

const limpiarFallos = (req) => {
  fallos.delete(claves(req).correo);
};

module.exports = { verificarIntentos, registrarFallo, limpiarFallos };

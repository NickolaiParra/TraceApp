// Cabeceras de seguridad para todas las respuestas de la API (OWASP ASVS, citado en el RNF-07).
// La API solo devuelve JSON y descargas de archivos, así que las políticas pueden ser estrictas:
// ninguna respuesta se muestra dentro de otra página ni carga recursos externos.
const cabecerasSeguridad = (req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=15552000',
    // Las respuestas llevan datos de tareas y personas: que el navegador no las guarde en caché
    'Cache-Control': 'no-store'
  });
  next();
};

module.exports = { cabecerasSeguridad };

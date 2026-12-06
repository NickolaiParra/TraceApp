const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

// '2026-11-05' → '05 nov 2026'
export function fecha(iso) {
  if (!iso) return ''
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d} ${MESES[Number(m) - 1]} ${a}`
}

// '2026-11-02T09:00' → '02 nov 2026 · 09:00' (o solo la fecha si no trae hora)
export function fechaHora(iso) {
  if (!iso) return ''
  return iso.length > 10 ? `${fecha(iso)} · ${iso.slice(11, 16)}` : fecha(iso)
}

// '2026-11-02T09:00' → '02 nov · 09:00'
export function fechaCorta(iso) {
  if (!iso) return ''
  const [, m, d] = iso.slice(0, 10).split('-')
  return `${d} ${MESES[Number(m) - 1]}${iso.length > 10 ? ` · ${iso.slice(11, 16)}` : ''}`
}

// Valor de un <select> → id: número con los datos de prueba, UUID (texto) con el backend.
export const idDe = (valor) => (/^\d+$/.test(String(valor)) ? Number(valor) : valor)

// Horas completas entre dos fechas ISO locales.
export function horasEntre(desde, hasta) {
  return Math.max(0, Math.floor((new Date(hasta) - new Date(desde)) / 3600000))
}

// Fecha y hora local actual en formato ISO corto. Con los datos de ejemplo se usa la fecha
// del escenario del prototipo para que plazos y SLA sean coherentes.
// El reloj de ejemplo arranca en esa fecha al abrir la app y avanza en tiempo real.
const AHORA_DEMO = new Date('2026-11-06T10:00:00Z').getTime()
const INICIO = Date.now()
export function ahora() {
  if (import.meta.env.VITE_DATOS_DEMO === 'true') return new Date(AHORA_DEMO + Date.now() - INICIO).toISOString().slice(0, 16)
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

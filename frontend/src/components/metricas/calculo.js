// Cálculo de indicadores a partir de las tareas y su historial.
import { horasEnPausa } from '../../services/api'
import { ahora, horasEntre } from '../../utils'

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const PERIODOS = { '7': 'Últimos 7 días', '30': 'Últimos 30 días', '90': 'Últimos 90 días', todo: 'Todo el historial' }

export const enPeriodo = (iso, periodo) => periodo === 'todo' || horasEntre(iso, ahora()) <= Number(periodo) * 24

// Rondas de ajuste (paquetes devueltos a la agencia) de una tarea.
export const rondasDe = (t) => t.rondas.length || Math.max(0, (t.ronda ?? 0) - 1)
export const aprobadaEnPrimera = (t) => t.estado === 'finalizado' && t.entregas.length === 1

// Estado del SLA calculado igual que en el detalle: horas consumidas (sin pausas) frente al plazo del tipo.
export function nivelSla(t, horasTotales) {
  if (!t.aceptadaEn) return 'pendiente'
  if (t.estado === 'finalizado') return t.sla === 'vencida' ? 'vencida' : 'en_tiempo'
  const corte = t.corteSla ?? ahora()
  const pct = (Math.max(0, horasEntre(t.aceptadaEn, corte) - horasEnPausa(t, corte)) / horasTotales) * 100
  return pct >= 100 ? 'vencida' : pct >= 80 ? 'por_vencer' : 'en_tiempo'
}

export const contar = (lista, clave) => lista.reduce((m, x) => { const k = clave(x); m[k] = (m[k] ?? 0) + 1; return m }, {})

// Días entre la aceptación y la primera entrega.
export const diasHastaEntrega = (t) => (t.aceptadaEn && t.entregas[0] ? horasEntre(t.aceptadaEn, t.entregas[0].fecha) / 24 : null)
export const promedio = (nums) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0)
export const decimal = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',').replace(',0', '')

// Semana (lunes a domingo) de una fecha: '19 al 25 oct'.
export function semanaDe(iso) {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  const lunes = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000)
  const domingo = new Date(lunes.getTime() + 6 * 86400000)
  const dia = (x) => String(x.getUTCDate()).padStart(2, '0')
  return {
    clave: lunes.toISOString().slice(0, 10),
    texto: lunes.getUTCMonth() === domingo.getUTCMonth()
      ? `${dia(lunes)} al ${dia(domingo)} ${MESES[domingo.getUTCMonth()]}`
      : `${dia(lunes)} ${MESES[lunes.getUTCMonth()]} al ${dia(domingo)} ${MESES[domingo.getUTCMonth()]}`,
  }
}

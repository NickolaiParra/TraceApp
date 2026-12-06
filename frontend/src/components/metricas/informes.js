// Arma el informe de métricas de cada rol: filtros, indicadores, gráficos y listas.
import { CAUSAS_AJUSTE, ESTADOS, NOMBRE_AGENCIA } from '../../data/catalogos'
import { fecha } from '../../utils'
import {
  PERIODOS, aprobadaEnPrimera, contar, decimal, diasHastaEntrega, enPeriodo, nivelSla, promedio, rondasDe, semanaDe,
} from './calculo'

const NIVELES = [['en_tiempo', 'En tiempo', 'exito'], ['por_vencer', 'Por vencer · 80 %', 'advertencia'], ['vencida', 'Vencida', 'error'], ['pendiente', 'Pendiente de aceptación', 'gris']]
const TONO_ESTADO = { correccion: 'advertencia', finalizado: 'exito', rechazada: 'error', cerrada_incumplimiento: 'error', por_aceptar: 'gris' }
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const lista = (ids) => (ids.length ? ids.join(', ') : 'Ninguna')
const filasEstado = (ts) => {
  const n = contar(ts, (t) => t.estado)
  return Object.keys(ESTADOS).filter((e) => n[e]).map((e) => ({ etiqueta: ESTADOS[e], valor: n[e], tono: TONO_ESTADO[e] ?? 'azul' }))
}
const filasSla = (niveles) => {
  const n = contar(niveles, (x) => x)
  return NIVELES.map(([k, etiqueta, tono]) => ({ etiqueta, valor: n[k] ?? 0, tono }))
}
const opciones = (pares) => [['', 'Todos'], ...pares]
const periodo = { clave: 'periodo', etiqueta: 'Periodo', opciones: Object.entries(PERIODOS) }

export const FILTROS_INICIALES = { periodo: '30', area: '', tipo: '', responsable: '' }

export function armarInforme(rol, tareas, f, { tipos, areas, responsables, usuario }) {
  const horas = (t) => tipos.find((x) => x.nombre === t.tipo)?.horasEntrega ?? 120
  const nombreArea = (p) => areas.find((a) => a.prefijo === p)?.nombre ?? p
  const activas = tareas.filter((t) => t.estado !== 'cancelada' && enPeriodo(t.fechaCreacion, f.periodo))

  if (rol === 'administrador_allianz') {
    const ts = activas.filter((t) => (!f.area || t.area === f.area) && (!f.tipo || t.tipo === f.tipo) && (!f.responsable || String(t.responsable) === f.responsable))
    const niveles = ts.map((t) => nivelSla(t, horas(t)))
    const porArea = contar(ts.flatMap((t) => Array(rondasDe(t)).fill(t.area)), (x) => x)
    const causas = contar(ts.flatMap((t) => t.rondas.map((r) => r.causa)), (x) => x)
    const primeras = ts.filter(aprobadaEnPrimera).map((t) => t.id)
    const sinCausa = ts.reduce((s, t) => s + rondasDe(t), 0) - Object.values(causas).reduce((a, b) => a + b, 0)
    return {
      titulo: 'Métricas', subtitulo: 'Administrador Allianz · Todas las áreas y todas las tareas',
      filtros: [
        periodo,
        { clave: 'area', etiqueta: 'Área', opciones: [['', 'Todas'], ...areas.map((a) => [a.prefijo, a.nombre])] },
        { clave: 'tipo', etiqueta: 'Tipo', opciones: opciones(tipos.map((t) => [t.nombre, t.nombre])) },
        { clave: 'responsable', etiqueta: 'Responsable de agencia', opciones: opciones(responsables.map((r) => [String(r.id), r.nombre])) },
      ],
      indicadores: [
        { texto: 'Tareas registradas', valor: ts.length, sub: plural(ts.filter((t) => t.estado === 'finalizado').length, 'finalizada', 'finalizadas'), tono: 'azul' },
        { texto: 'SLA vencido', valor: niveles.filter((n) => n === 'vencida').length, sub: `${niveles.filter((n) => n === 'por_vencer').length} más por vencer`, tono: 'error' },
        { texto: 'Rondas de ajuste totales', valor: ts.reduce((s, t) => s + rondasDe(t), 0), sub: 'Veces que la entrega vuelve a la agencia para corregir', tono: 'azul' },
        { texto: 'Aprobadas en 1.ª entrega', valor: primeras.length, sub: lista(primeras), tono: 'exito' },
      ],
      graficos: [
        { id: 'g-estado', titulo: 'Tareas por estado', subtitulo: 'Total de tareas del periodo', filas: filasEstado(ts) },
        { id: 'g-sla', titulo: 'Estado del SLA', subtitulo: 'Tareas con tiempo comprometido', filas: filasSla(niveles) },
        { id: 'g-area', titulo: 'Rondas de ajuste por área', subtitulo: `Paquetes de ajuste · Prefijos ${areas.map((a) => a.prefijo).join(', ')}`,
          filas: Object.entries(porArea).sort((a, b) => b[1] - a[1]).map(([p, v]) => ({ etiqueta: `${p} · ${nombreArea(p)}`, valor: v })) },
        { id: 'g-causa', titulo: 'Causa de las rondas de ajuste', subtitulo: 'Solo visible para el Administrador',
          filas: [
            ...Object.keys(CAUSAS_AJUSTE).map((c, i) => ({ etiqueta: CAUSAS_AJUSTE[c], valor: causas[c] ?? 0, tono: ['error', 'advertencia', 'azul'][i] })),
            ...(sinCausa > 0 ? [{ etiqueta: 'Sin causa registrada', valor: sinCausa, tono: 'gris' }] : []),
          ] },
      ],
    }
  }

  if (rol === 'agencia') {
    const ts = activas.filter((t) => t.estado !== 'rechazada' && (!f.tipo || t.tipo === f.tipo) && (!f.responsable || String(t.responsable) === f.responsable))
    const semanas = Object.values(ts.reduce((m, t) => { const s = semanaDe(t.fechaCreacion); m[s.clave] = { ...s, valor: (m[s.clave]?.valor ?? 0) + 1 }; return m }, {}))
      .sort((a, b) => a.clave.localeCompare(b.clave))
    const aceptadas = ts.filter((t) => t.aceptadaEn)
    const niveles = ts.map((t) => nivelSla(t, horas(t)))
    const cumplen = aceptadas.filter((t) => nivelSla(t, horas(t)) !== 'vencida').length
    const pctAns = aceptadas.length ? Math.round((cumplen / aceptadas.length) * 100) : 0
    const conEntrega = ts.filter((t) => t.entregas.length)
    const dias = conEntrega.map(diasHastaEntrega).filter((d) => d != null)
    const porTipo = Object.entries(conEntrega.reduce((m, t) => { (m[t.tipo] ??= []).push(diasHastaEntrega(t)); return m }, {}))
    const dist = contar(conEntrega, (t) => Math.min(rondasDe(t), 3))
    return {
      titulo: 'Métricas', subtitulo: `Agencia · ${NOMBRE_AGENCIA}`,
      filtros: [
        periodo,
        { clave: 'responsable', etiqueta: 'Responsable de agencia', opciones: opciones(responsables.map((r) => [String(r.id), r.nombre])) },
        { clave: 'tipo', etiqueta: 'Tipo', opciones: opciones(tipos.map((t) => [t.nombre, t.nombre])) },
      ],
      indicadores: [
        { texto: 'Tareas por semana', valor: decimal(promedio(semanas.map((s) => s.valor))), sub: 'Promedio del periodo', tono: 'azul' },
        { texto: 'Tiempo promedio de entrega', valor: `${decimal(promedio(dias))} d`, sub: 'De la aceptación a la primera entrega', tono: 'azul' },
        { texto: 'Cumplimiento del acuerdo de servicio', valor: `${pctAns} %`, sub: `ANS: Acuerdo de Nivel de Servicio. ${cumplen} de ${aceptadas.length} con SLA activo`, tono: pctAns >= 80 ? 'exito' : 'advertencia' },
        { texto: 'Rondas de ajuste por tarea', valor: decimal(promedio(conEntrega.map(rondasDe))), sub: 'En tareas con entrega', tono: 'azul' },
      ],
      graficos: [
        { id: 'g-semana', titulo: 'Tareas por semana', subtitulo: 'Tareas recibidas por semana', filas: semanas.map((s) => ({ etiqueta: s.texto, valor: s.valor })) },
        { id: 'g-ans', titulo: 'Tiempo promedio frente al acuerdo de servicio', subtitulo: `ANS: plazo pactado con ${NOMBRE_AGENCIA} por tipo de entregable · La marca indica el plazo`,
          filas: porTipo.map(([tipo, ds]) => {
            const prom = promedio(ds); const plazo = (tipos.find((x) => x.nombre === tipo)?.horasEntrega ?? 120) / 24
            return { etiqueta: `${tipo} · plazo ${decimal(plazo)} d`, valor: prom, max: Math.max(prom, plazo), referencia: plazo, texto: `${decimal(prom)} d`, tono: prom <= plazo ? 'exito' : 'error' }
          }) },
        { id: 'g-sla', titulo: 'Estado del SLA', subtitulo: 'Tareas de la agencia', filas: filasSla(niveles) },
        { id: 'g-rondas', titulo: 'Rondas de ajuste por tarea', subtitulo: 'Tareas con al menos una entrega',
          filas: [['Sin rondas de ajuste', 'gris'], ['1 ronda de ajuste', 'azul'], ['2 rondas de ajuste', 'advertencia'], ['3 o más rondas', 'error']].map(([e, tono], i) => ({ etiqueta: e, valor: dist[i] ?? 0, tono })) },
      ],
    }
  }

  if (rol === 'revisor') {
    const revs = tareas.flatMap((t) => {
      const r = t.revisiones.filter((x) => x.jefe === usuario.id).at(-1)
      return r && enPeriodo(r.enviadaEn, f.periodo) ? [{ t, r }] : []
    })
    const pendientes = revs.filter(({ r }) => r.estado === 'pendiente')
    const primeras = revs.filter(({ r }) => r.estado === 'visto_bueno' && r.version === 1)
    const item = (texto) => ({ t, r }) => ({ id: t.id, nombre: t.nombre, detalle: texto(r), enlace: `/jefe/tareas/${t.id}` })
    return {
      titulo: 'Métricas', subtitulo: 'Jefe de área · Solo tareas que Allianz te envía',
      filtros: [periodo],
      indicadores: [
        { texto: 'Pendientes de tu revisión', valor: pendientes.length, sub: lista(pendientes.map(({ t }) => t.id)), tono: 'advertencia' },
        { texto: 'Aprobadas en primera entrega', valor: primeras.length, sub: lista(primeras.map(({ t }) => t.id)), tono: 'exito' },
      ],
      graficos: [],
      listas: [
        { id: 'l-pend', titulo: 'Pendientes de revisión', vacio: 'No tienes revisiones pendientes.', items: pendientes.map(item((r) => `Enviada el ${fecha(r.enviadaEn)} · Entrega v${r.version}`)) },
        { id: 'l-prim', titulo: 'Aprobadas en primera entrega', vacio: 'Aún no hay tareas con visto bueno en la primera entrega.', items: primeras.map(item((r) => `Visto bueno el ${fecha(r.respondidaEn)} · Entrega v${r.version}`)) },
      ],
    }
  }

  // Solicitante
  const ts = activas.filter((t) => t.area === usuario.area)
  const enCurso = ts.filter((t) => !['finalizado', 'rechazada', 'cerrada_incumplimiento'].includes(t.estado))
  const finalizadas = ts.filter((t) => t.estado === 'finalizado')
  const primeras = ts.filter(aprobadaEnPrimera).map((t) => t.id)
  const area = nombreArea(usuario.area)
  return {
    titulo: 'Métricas', subtitulo: `Solicitante · Solo tu área: ${area} (${usuario.area})`,
    filtros: [periodo],
    indicadores: [
      { texto: 'Solicitudes del área', valor: ts.length, sub: `Prefijo ${usuario.area}`, tono: 'azul' },
      { texto: 'En curso', valor: enCurso.length, sub: [...new Set(enCurso.map((t) => ESTADOS[t.estado]))].join(' y ') || 'Ninguna', tono: 'advertencia' },
      { texto: 'Finalizadas', valor: finalizadas.length, sub: lista(finalizadas.map((t) => t.id)), tono: 'exito' },
      { texto: 'Aprobadas en 1.ª entrega', valor: primeras.length, sub: lista(primeras), tono: 'exito' },
    ],
    graficos: [
      { id: 'g-estado', titulo: 'Solicitudes por estado', subtitulo: `Solo ${area}`, filas: filasEstado(ts) },
      { id: 'g-rondas', titulo: 'Rondas de ajuste por solicitud', subtitulo: `Solo ${area} · Paquetes de ajuste`,
        filas: ts.map((t) => ({ etiqueta: t.id, valor: rondasDe(t) })).sort((a, b) => b.valor - a.valor) },
    ],
  }
}

// Texto con los filtros activos (para el modal y el archivo exportado).
export function resumenFiltros(informe, f) {
  return informe.filtros.map((x) => `${x.etiqueta}: ${(x.opciones.find(([v]) => v === f[x.clave])?.[1] ?? 'Todos').toLowerCase()}`).join('. ')
}

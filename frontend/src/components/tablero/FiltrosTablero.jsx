import Selector from '../Selector'
import { ESTADOS, PRIORIDADES } from '../../data/catalogos'

export const FILTROS_VACIOS = { texto: '', estado: '', area: '', prioridad: '', fecha: '', tipo: '', ocultarFinalizadas: false }

const opciones = (obj) => Object.entries(obj).map(([valor, texto]) => ({ valor, texto }))
const OPC_FECHA = [
  { valor: 'vencidas', texto: 'Vencidas' },
  { valor: 'semana', texto: 'Próximos 7 días' },
  { valor: 'despues', texto: 'Más de 7 días' },
]

export default function FiltrosTablero({ filtros, setFiltros, tipos, areas, total }) {
  const cambiar = (campo) => (e) => setFiltros({ ...filtros, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  return (
    <div className="filtros" role="search" aria-label="Filtrar tareas">
      <div className="campo filtros__buscar">
        <label className="campo__etiqueta" htmlFor="buscar-tarea">Buscar tarea</label>
        <input id="buscar-tarea" className="campo__input" type="search" placeholder="Buscar por ID o nombre de tarea" value={filtros.texto} onChange={cambiar('texto')} />
      </div>
      <Selector etiqueta="Estado" placeholder="Todos" opciones={opciones(ESTADOS).filter((o) => !['rechazada', 'cerrada_incumplimiento'].includes(o.valor))} value={filtros.estado} onChange={cambiar('estado')} />
      <Selector etiqueta="Área" placeholder="Todas" opciones={areas.map((a) => ({ valor: a.prefijo, texto: a.nombre }))} value={filtros.area} onChange={cambiar('area')} />
      <Selector etiqueta="Prioridad" placeholder="Todas" opciones={opciones(PRIORIDADES)} value={filtros.prioridad} onChange={cambiar('prioridad')} />
      <Selector etiqueta="Fecha límite" placeholder="Todas" opciones={OPC_FECHA} value={filtros.fecha} onChange={cambiar('fecha')} />
      <Selector etiqueta="Tipo" placeholder="Todos" opciones={tipos.map((t) => ({ valor: t.nombre, texto: t.nombre }))} value={filtros.tipo} onChange={cambiar('tipo')} />
      <label className="casilla filtros__casilla">
        <input type="checkbox" checked={filtros.ocultarFinalizadas} onChange={cambiar('ocultarFinalizadas')} />
        Ocultar finalizadas
      </label>
      <p className="filtros__total" aria-live="polite">{total} {total === 1 ? 'tarea' : 'tareas'}</p>
    </div>
  )
}

// Fecha de referencia de los datos de prueba (el escenario del prototipo).
export const HOY = '2026-11-06'
const dias = (iso) => (new Date(iso) - new Date(HOY)) / 86400000

export function aplicarFiltros(tareas, f, { soloDe } = {}) {
  const texto = f.texto.trim().toLowerCase()
  return tareas.filter((t) => {
    if (soloDe && t.responsableAllianz !== soloDe && t.responsable !== soloDe) return false
    if (texto && !`${t.id} ${t.nombre}`.toLowerCase().includes(texto)) return false
    if (f.estado ? t.estado !== f.estado : t.estado === 'cancelada') return false
    if (f.area && t.area !== f.area) return false
    if (f.prioridad && t.prioridad !== f.prioridad) return false
    if (f.tipo && t.tipo !== f.tipo) return false
    if (f.ocultarFinalizadas && t.estado === 'finalizado') return false
    if (f.fecha) {
      const d = dias(t.fechaLimite)
      if (f.fecha === 'vencidas' && !(d < 0 && t.estado !== 'finalizado')) return false
      if (f.fecha === 'semana' && !(d >= 0 && d <= 7)) return false
      if (f.fecha === 'despues' && !(d > 7)) return false
    }
    return true
  })
}

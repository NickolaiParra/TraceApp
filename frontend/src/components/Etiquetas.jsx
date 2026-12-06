import Icono from './Icono'
import { ESTADOS, PRIORIDADES, ROLES, SLA } from '../data/catalogos'

export function EtiquetaEstado({ estado }) {
  return <span className={`etiqueta estado--${estado}`}>{ESTADOS[estado]}</span>
}

const SIMBOLO_PRIORIDAD = { alta: '⌃', media: '=', baja: '⌄' }

export function EtiquetaPrioridad({ prioridad }) {
  return (
    <span className={`etiqueta prioridad--${prioridad}`}>
      <span aria-hidden="true">{SIMBOLO_PRIORIDAD[prioridad]}</span>
      {PRIORIDADES[prioridad]}
    </span>
  )
}

const ICONO_SLA = { en_tiempo: 'check', entregada: 'check', por_vencer: 'reloj', vence_manana: 'reloj', vencida: 'alerta', no_iniciado: 'reloj' }

export function EtiquetaSla({ sla }) {
  return (
    <span className={`etiqueta sla sla--${sla}`}>
      <Icono nombre={ICONO_SLA[sla]} tamano={14} />
      {SLA[sla]}
    </span>
  )
}

export function EtiquetaRol({ rol }) {
  return <span className={`etiqueta rol--${rol}`}>{ROLES[rol].nombre}</span>
}

export function Avatar({ nombre }) {
  const iniciales = nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  return <span className="avatar" aria-hidden="true">{iniciales}</span>
}

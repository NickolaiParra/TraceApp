import { fechaHora } from '../../utils'

// Tarjeta «Información general» del detalle de tarea.
export default function InfoGeneral({ tarea, areaNombre, nombreDe, responsableAllianz = true }) {
  const datos = [
    ['Área', areaNombre],
    ['Tipo de entregable', tarea.tipo],
    responsableAllianz ? ['Responsable Allianz', nombreDe(tarea.responsableAllianz)] : ['Cliente', 'Cliente Allianz'],
    ['Responsable agencia', nombreDe(tarea.responsable)],
    ['Fecha de creación', fechaHora(tarea.fechaCreacion)],
    ['Fecha límite', fechaHora(tarea.fechaLimite)],
    ['Ronda de ajuste actual', tarea.ronda > 0 ? `Ronda de ajuste ${tarea.ronda}${tarea.entregas.length ? ` · Entrega v${tarea.entregas.at(-1).version}` : ''}` : 'Sin rondas de ajuste'],
    ['Aceptación de la agencia', tarea.aceptadaEn ? fechaHora(tarea.aceptadaEn) : 'Pendiente'],
  ]
  return (
    <section className="tarjeta" aria-labelledby="info-general">
      <h2 id="info-general" className="tarjeta__titulo">Información general</h2>
      <dl className="datos">
        {datos.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
    </section>
  )
}
